-- Only aggregate visible cases. Reuse roster MFA, registrar, hold and conflict rules.
create function public.authority_reporting(p_authority_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 today date := (now() at time zone 'UTC')::date;
begin
 return (
 with roster as materialized (select public.authority_review_roster(p_authority_id) as payload),
 files as materialized (
   select e.id,(e.created_at at time zone 'UTC')::date as opened,
     coalesce(t.region,'Unallocated') as region,coalesce(u.email,'Awaiting handover') as officer
   from roster cross join lateral jsonb_to_recordset(payload->'cases') c(id uuid,officer uuid)
   join authority_enrolment_private.enrolments e on e.id=c.id and e.authority_id=p_authority_id
   left join authority_enrolment_private.staff s on s.authority_id=e.authority_id and s.user_id=c.officer and s.active
   left join auth.users u on u.id=s.user_id
   left join authority_enrolment_private.teams t on t.authority_id=s.authority_id and t.id=s.team_id
 ),
 periods as (
   select least(today,(date_trunc('month',today::timestamp)+make_interval(months=>1-i))::date-1) as cutoff
   from generate_series(0,5) i
 ),
 snapshots as materialized (
   select f.*,p.cutoff,r.action as review,(r.data->>'due')::date as due,
     d.action as decision,d.valid_until-p.cutoff as days,a.action as application,
     x.action as intervention,x.deadline
   from periods p join files f on f.opened<=p.cutoff
   left join lateral (
     select action,data from authority_enrolment_private.review_events
     where enrolment_id=f.id and occurred_at<((p.cutoff+1)::timestamp at time zone 'UTC')
     order by revision desc limit 1
   ) r on true
   left join lateral (
     select action,valid_until from authority_enrolment_private.registration_events
     where enrolment_id=f.id and occurred<((p.cutoff+1)::timestamp at time zone 'UTC')
     and action in ('approve','conditional') order by seq desc limit 1
   ) d on true
   left join lateral (
     select action from authority_enrolment_private.registration_events
     where enrolment_id=f.id and occurred<((p.cutoff+1)::timestamp at time zone 'UTC')
     and action in ('apply','renew','approve','conditional') order by seq desc limit 1
   ) a on true
   left join lateral (
     select action,deadline from authority_enrolment_private.registration_events
     where enrolment_id=f.id and occurred<((p.cutoff+1)::timestamp at time zone 'UTC')
     and action in ('intervene','respond','resolve') order by seq desc limit 1
   ) x on true
 ),
 totals as (
   select case grouping(region,officer,opened_year) when 7 then 'all' when 3 then 'region'
      when 5 then 'officer' else 'cohort' end as kind,
     coalesce(region,officer,opened_year,'Authority') as label,
     count(*) as files,count(*) filter(where review in ('submit','reply')) as ready,
     count(*) filter(where review='request' and due<today) as late,
     count(*) filter(where review='request' and due between today and today+7) as soon,
     count(*) filter(where intervention='intervene' and deadline<today) as overdue,
     count(*) filter(where intervention='intervene') as waiting,
     count(*) filter(where intervention='respond') as responses,
     count(*) filter(where application='apply') as initial,
     count(*) filter(where application='renew') as renewals,
     count(*) filter(where days>=0) as current_count,
     count(*) filter(where days>=0 and decision='conditional') as conditional,
     count(*) filter(where days<0) as expired,
     count(*) filter(where days between 0 and 30) as first30,
     count(*) filter(where days between 31 and 60) as next30,
     count(*) filter(where days between 61 and 90) as final30,
     count(*) filter(where days between 0 and 90 and application='renew') as filed
   from (select *,to_char(opened,'YYYY') as opened_year from snapshots where cutoff=today) current_files
   group by grouping sets ((),(region),(officer),(opened_year))
 ),
 trend as (
   select p.cutoff,count(s.id) as files,count(*) filter(where days>=0) as current_count,
     count(*) filter(where review='request' and due<p.cutoff) as late,
     count(*) filter(where intervention='intervene' and deadline<p.cutoff) as overdue
   from periods p left join snapshots s using(cutoff) group by p.cutoff
 )
 select jsonb_build_object('today',today,'rows',(select jsonb_agg(t order by kind,files desc,label) from totals t),
   'trend',(select jsonb_agg(h order by cutoff) from trend h)) from roster
 );
end $$;
revoke all on function public.authority_reporting(uuid) from public,anon,authenticated,service_role;
grant execute on function public.authority_reporting(uuid) to authenticated;
