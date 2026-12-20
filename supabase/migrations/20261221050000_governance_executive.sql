-- Fixed authority scope and reporting periods. Counts are masked before leaving Postgres.
create table authority_enrolment_private.executive_exports(
 id uuid primary key default gen_random_uuid(), authority_id uuid not null references authority_enrolment_private.organisations,
 actor uuid not null, generated timestamptz not null default now(), edition int not null default 1,
 format text not null check(format in ('csv','print')), report jsonb not null
);
alter table authority_enrolment_private.executive_exports enable row level security;
revoke all on authority_enrolment_private.executive_exports from public,anon,authenticated,service_role;
create trigger preserve_executive_exports before update or delete or truncate on authority_enrolment_private.executive_exports
 for each statement execute function authority_enrolment_private.reject_evidence_change();

-- Zero can be displayed unless the population itself is suppressed. Protect
-- small complementary counts too, e.g. 18 current out of 20 open files.
create function authority_enrolment_private.executive_cell(n bigint,base bigint)
returns bigint language sql immutable strict set search_path='' as $$
 select case when n>=0 and n<=base and base not between 1 and 4
  and n not between 1 and 4 and base-n not between 1 and 4 then n end
$$;
create function authority_enrolment_private.executive_part(n bigint,base bigint,population bigint)
returns bigint language sql immutable strict set search_path='' as $$
 select authority_enrolment_private.executive_cell(n,authority_enrolment_private.executive_cell(base,population))
$$;
create function authority_enrolment_private.executive_fields(row_data jsonb,fields text[])
returns jsonb language sql immutable set search_path='' as $$
 select jsonb_object_agg(k,authority_enrolment_private.executive_part((row_data->>k)::bigint,
   (row_data->>(case k when 'conditional' then 'current_count' when 'checks_late' then 'checks_open'
    when 'overdue' then case when row_data ? 'waiting' then 'waiting' else 'files' end else 'files' end))::bigint,
   (row_data->>'files')::bigint))
 from unnest(fields) k
$$;

-- Do not release regional totals if one small region could be recovered by
-- subtraction. Suppress a whole metric column when one region needs masking.
create function authority_enrolment_private.executive_register(source_data jsonb)
returns jsonb language sql immutable set search_path='' as $$
 with all_files as (select v from jsonb_array_elements(source_data->'rows') v where v->>'kind'='all'),
 regions as (
  select v->>'label' label,authority_enrolment_private.executive_fields(v,array['files','current_count','late','overdue']) cells
  from jsonb_array_elements(source_data->'rows') v where v->>'kind'='region'
 ), safe as (
  select bool_and(cells->>'files' is not null) visible,
   bool_and(cells->>'current_count' is not null) cur,bool_and(cells->>'late' is not null) late,
   bool_and(cells->>'overdue' is not null) overdue from regions
 )
 select jsonb_build_object('summary',authority_enrolment_private.executive_fields(v,
  array['files','current_count','late','overdue','initial','renewals','conditional','expired','ready','suspended',
   'registration_closed','checks_open','checks_late','waiting','responses']),
  'trend',(select jsonb_agg(jsonb_build_object('cutoff',x->'cutoff')||
    authority_enrolment_private.executive_fields(x,array['files','current_count','late','overdue']) order by x->>'cutoff')
    from jsonb_array_elements(source_data->'trend') x),
  'regions',case when safe.visible is false then null else coalesce((select jsonb_agg(jsonb_build_object(
   'label',label,'files',cells->'files','current_count',case when safe.cur then cells->'current_count' end,
   'late',case when safe.late then cells->'late' end,'overdue',case when safe.overdue then cells->'overdue' end)
   order by label) from regions),'[]') end)
 from all_files,safe
$$;

-- Fixed cohorts use one outcome per file per month and the first plan opening
-- in the mature 90-day cohort. No free text, evidence content or individual IDs.
create function authority_enrolment_private.executive_activity(org uuid,ids uuid[],as_of date)
returns jsonb language sql stable set search_path='' as $$
 with files as materialized (
  select id,coalesce(assigned_officer_id,created_by) officer from authority_enrolment_private.general_enrolments
  where authority_id=org and id=any(ids) and closed_at is null
 ), periods as (
  select (date_trunc('month',as_of::timestamp)-make_interval(months=>i))::date first_day,
   least(as_of,(date_trunc('month',as_of::timestamp)+make_interval(months=>1-i))::date-1) cutoff
  from generate_series(0,5) i
 ), reviews as materialized (
  select e.enrolment_id id,e.revision,e.action,(e.occurred_at at time zone 'UTC')::date occurred,
   e.data->>'finding' finding,lag(e.action) over(partition by e.enrolment_id order by e.revision) prior
  from authority_enrolment_private.review_events e join files f on f.id=e.enrolment_id
  where e.occurred_at<((as_of+1)::timestamp at time zone 'UTC')
 ), outcomes as (
  select distinct on(p.cutoff,r.id) p.cutoff,r.id,r.finding,r.prior from periods p
  join reviews r on r.action='record' and r.occurred between p.first_day and p.cutoff
  order by p.cutoff,r.id,r.revision desc
 ), quality as (
  select p.cutoff,count(o.id) completed,count(*) filter(where o.finding='sufficient') sufficient,
   count(*) filter(where o.prior='reply') clarified from periods p left join outcomes o using(cutoff) group by p.cutoff
 ), events as materialized (
  select e.enrolment_id id,e.seq,e.stage,(e.recorded_at at time zone 'UTC')::date logged,e.follow_up,
   lag(e.stage) over(partition by e.enrolment_id order by e.seq) previous
  from authority_enrolment_private.support_events e join files f on f.id=e.enrolment_id
  where e.recorded_at<((as_of+1)::timestamp at time zone 'UTC')
 ), starts as (
  select distinct on(id) id,seq,logged from events
  where logged between as_of-120 and as_of-31 and (previous is null or previous='resolve') and stage<>'resolve'
  order by id,seq
 ), support as (
  select count(*) opened,count(closed) resolved,count(*) filter(where referral is not null and (closed is null or referral<closed)) referred
  from (select s.id,min(e.seq) filter(where e.stage='resolve') closed,min(e.seq) filter(where e.stage='refer') referral
    from starts s join events e on e.id=s.id and e.seq>=s.seq and e.logged<=s.logged+30 group by s.id) plans
 ), formal_events as materialized (
  select r.enrolment_id id,r.seq,r.action,(r.occurred at time zone 'UTC')::date logged
  from authority_enrolment_private.registration_events r join files f on f.id=r.enrolment_id
  where r.action in ('intervene','resolve') and r.occurred<((as_of+1)::timestamp at time zone 'UTC')
 ), formal as (
  select count(distinct s.id) opened,count(distinct r.id) resolved
  from (select distinct on(id) * from formal_events where action='intervene'
    and logged between as_of-120 and as_of-31 order by id,seq) s
  left join formal_events r on r.id=s.id and r.seq>s.seq and r.action='resolve' and r.logged<=s.logged+30
 ), latest_plan as (select distinct on(id) id,stage,follow_up from events order by id,seq desc),
 latest_review as (select distinct on(id) id,action from reviews order by id,revision desc),
 deadlines as materialized (
  select f.id,f.officer,d.valid_until expiry,a.action='renew' filed,
   case when r.action in ('submit','reply') or (st.phase='open' and a.action in ('apply','renew')) then as_of end pending,
   case when s.stage<>'resolve' then greatest(s.follow_up,as_of) end support_check,
   case when phase='open' and st.check_due is not null then greatest(st.check_due,as_of) end condition_check
  from files f cross join lateral authority_enrolment_private.registration_state(f.id,as_of) st
  left join lateral (select valid_until from authority_enrolment_private.registration_events
    where enrolment_id=f.id and action in ('approve','conditional') and occurred<((as_of+1)::timestamp at time zone 'UTC')
    order by seq desc limit 1) d on st.phase='open'
  left join lateral (select action from authority_enrolment_private.registration_events
    where enrolment_id=f.id and action in ('apply','renew','approve','conditional') and occurred<((as_of+1)::timestamp at time zone 'UTC')
    order by seq desc limit 1) a on true
  left join latest_review r on r.id=f.id
  left join latest_plan s on s.id=f.id
 ), bands as (
  select as_of+lo first_day,as_of+hi last_day from (values(0,30),(31,60),(61,90)) b(lo,hi)
 ), forecast as (
  select b.first_day,b.last_day,count(d.id) work,
   count(*) filter(where d.expiry between b.first_day and b.last_day) expiring,
   count(*) filter(where d.expiry between b.first_day and b.last_day and d.filed) filed
  from bands b left join deadlines d on d.expiry between b.first_day and b.last_day
    or d.pending between b.first_day and b.last_day or d.support_check between b.first_day and b.last_day
    or d.condition_check between b.first_day and b.last_day
  group by b.first_day,b.last_day
 ), staff_load as (
  select officer,count(*) n from files group by officer
 ), capacity_counts as (
  select count(*) owners,count(*) filter(where n>=coalesce((select (settings->>'capacity')::int
   from authority_enrolment_private.monitor_settings where authority_id=org order by revision desc limit 1),30)) at_limit
  from staff_load
 ), workload as (
  select count(*) total,count(*) filter(where stage<>'resolve') active,
   count(*) filter(where stage='refer') referrals,count(*) filter(where stage<>'resolve' and follow_up<as_of) late
  from files left join latest_plan using(id)
 )
 select jsonb_build_object(
  'owners',authority_enrolment_private.executive_cell(owners,owners),
  'atLimit',authority_enrolment_private.executive_cell(at_limit,owners),
  'quality',(select jsonb_agg(jsonb_build_object('cutoff',cutoff,
    'completed',authority_enrolment_private.executive_cell(completed,total),
    'sufficient',authority_enrolment_private.executive_part(sufficient,completed,total),
    'clarified',authority_enrolment_private.executive_part(clarified,completed,total)) order by cutoff) from quality),
  'support',jsonb_build_object('from',as_of-120,'to',as_of-31,
    'formal',authority_enrolment_private.executive_cell(formal.opened,total),
    'formalResolved',authority_enrolment_private.executive_part(formal.resolved,formal.opened,total),
    'opened',authority_enrolment_private.executive_cell(support.opened,total),
    'resolved',authority_enrolment_private.executive_part(support.resolved,support.opened,total),
    'referred',authority_enrolment_private.executive_part(referred,support.opened,total),
    'active',authority_enrolment_private.executive_cell(active,total),
    'referrals',authority_enrolment_private.executive_part(referrals,active,total),
    'late',authority_enrolment_private.executive_part(late,active,total)),
  'forecast',(select jsonb_agg(jsonb_build_object('from',first_day,'to',last_day,
    'work',authority_enrolment_private.executive_cell(work,total),
    'expiring',authority_enrolment_private.executive_cell(expiring,total),
    'filed',authority_enrolment_private.executive_part(filed,expiring,total)) order by first_day) from forecast))
 from workload,support,formal,capacity_counts
$$;

revoke all on function authority_enrolment_private.executive_part(bigint,bigint,bigint),authority_enrolment_private.executive_cell(bigint,bigint),
 authority_enrolment_private.executive_fields(jsonb,text[]),authority_enrolment_private.executive_register(jsonb),
 authority_enrolment_private.executive_activity(uuid,uuid[],date) from public,anon,authenticated,service_role;

create function public.authority_executive(p_authority_id uuid,p_format text default 'view')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 data jsonb; ids uuid[]; output jsonb; region text; capacity int; export_id uuid;
 today date:=(now() at time zone 'UTC')::date;
begin
 if p_format is null or p_format not in ('view','csv','print') then raise invalid_parameter_value;end if;
 perform authority_enrolment_private.require_admin(p_authority_id);
 if not exists(select from authority_enrolment_private.staff where user_id=auth.uid()
  and authority_id=p_authority_id and active and is_registrar) then raise insufficient_privilege;end if;
 select coalesce(array_agg((x->>'id')::uuid),'{}') into ids
  from jsonb_array_elements(public.authority_review_roster(p_authority_id)->'cases') x;
 data:=public.authority_reporting(p_authority_id);
 if (select (x->>'files')::int from jsonb_array_elements(data->'rows') x where x->>'kind'='all')
  is distinct from cardinality(ids) then raise exception using errcode='PT409';end if;
 select jurisdiction into region from authority_enrolment_private.legislative_events
  where authority_id=p_authority_id and operation in ('map','clear') order by seq desc limit 1;
 select (settings->>'capacity')::int into capacity from authority_enrolment_private.monitor_settings
  where authority_id=p_authority_id order by revision desc limit 1;
 output:=jsonb_build_object('edition',1,'today',today,'generated',now(),'minimum',5,'jurisdiction',region,
  'authority',(select name from authority_enrolment_private.organisations where id=p_authority_id),
  'capacity',coalesce(capacity,30),'status','preview')
  ||authority_enrolment_private.executive_register(data)
  ||authority_enrolment_private.executive_activity(p_authority_id,ids,today);
 if p_format<>'view' then
  insert into authority_enrolment_private.executive_exports(authority_id,actor,format,report)
   values(p_authority_id,auth.uid(),p_format,output) returning id into export_id;
  output:=output||jsonb_build_object('reference',export_id);
 end if;
 return output;
end $$;
revoke all on function public.authority_executive(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.authority_executive(uuid,text) to authenticated;
