-- Registration lifecycle only. Enrolment, evidence, visits and safeguarding holds
-- retain their own access controls and histories. Never alter a prior decision.
alter table authority_enrolment_private.registration_events
 drop constraint registration_events_action_check,
 add constraint registration_events_action_check check(action in
 ('apply','renew','approve','conditional','intervene','respond','resolve','verify','suspend','resume','close','reopen')),
 add constraint registrar_lifecycle check(action not in ('verify','suspend','resume','close','reopen') or capacity='registrar');
create trigger preserve_registration before update or delete or truncate
 on authority_enrolment_private.registration_events for each statement
 execute function authority_enrolment_private.reject_evidence_change();

-- Freeze the check date at approval. Earlier approvals use their original expiry.
create function authority_enrolment_private.registration_state(eid uuid,as_of date)
returns table(phase text,check_due date)
language sql stable set search_path='' as $$
 with history as materialized (
   select seq,action,deadline,valid_until from authority_enrolment_private.registration_events
   where enrolment_id=eid and occurred<((as_of+1)::timestamp at time zone 'UTC')
 )
 select coalesce((select case action when 'suspend' then 'suspended' when 'close' then 'closed' else 'open' end
   from history where action in ('suspend','resume','close','reopen') order by seq desc limit 1),'open'),
   (select case when action='conditional' then coalesce(deadline,valid_until) end
    from history where action in ('approve','conditional','verify') order by seq desc limit 1)
$$;
revoke all on function authority_enrolment_private.registration_state(uuid,date) from public,anon,authenticated,service_role;

-- Database and UI use the same transition rules. Reopening restores the original
-- dates and outstanding work. It never grants a new registration period.
create function authority_enrolment_private.lifecycle_allowed(phase text,cmd text,has_case boolean,needs_check boolean,has_request boolean)
returns boolean language sql immutable set search_path='' as $$
 select case
  when phase='closed' then cmd='reopen'
  when phase='suspended' then cmd='resume'
  when cmd in ('reopen','resume') then false
  when cmd='suspend' then has_case
  when cmd='close' then has_case and not has_request
  when cmd='verify' then needs_check and not has_request
  when cmd in ('approve','conditional') then not needs_check
  else true end
$$;
revoke all on function authority_enrolment_private.lifecycle_allowed(text,text,boolean,boolean,boolean) from public,anon,authenticated,service_role;

create or replace function public.authority_registration(p_authority_id uuid,p_id uuid default null,p_action text default 'list',
 p_expected integer default null,p_message text default null,p_conditions text default null,p_date date default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 m jsonb; links jsonb; item jsonb; result jsonb:='[]'; history jsonb;
 e authority_enrolment_private.enrolments; who text; registrar boolean:=false;
 phase text; check_due date; check_days integer; grace_days integer;
 v integer; pending text; outcome text; expiry date; intervention text; followup date;
 today date:=(now() at time zone 'UTC')::date; policy_version integer;
begin
 if p_action is null or p_action not in ('list','read','apply','renew','approve','conditional','intervene','respond','resolve','verify','suspend','resume','close','reopen')
    or (p_action='list')<>(p_id is null) then raise invalid_parameter_value;end if;
 m:=public.authority_my_workspaces();
 if (m->>'staff_mfa_required')::boolean is distinct from false then raise insufficient_privilege;end if;
 if p_authority_id is null then
  who:='guardian'; links:=m->'guardian_enrolments';
 else
  perform authority_enrolment_private.require_admin(p_authority_id);
  select is_registrar into registrar from authority_enrolment_private.staff
    where authority_id=p_authority_id and user_id=auth.uid() and active;
  who:=case when registrar then 'registrar' else 'officer' end;
  links:=m->'managed_enrolments';
 end if;
 for item in select value from jsonb_array_elements(links)
   where (p_authority_id is null or (value->>'authority_id')::uuid=p_authority_id)
    and (p_id is null or (value->>'id')::uuid=p_id) and value->>'status'<>'closed'
 loop
  if p_id is not null then
   if who='guardian' then
    select * into e from authority_enrolment_private.enrolments where id=p_id for update;
    if authority_enrolment_private.live_reviewer(p_id) is distinct from 'guardian' then raise insufficient_privilege;end if;
   else
    e:=authority_enrolment_private.lock_case(p_id,who='registrar');
    if e.authority_id is distinct from p_authority_id then raise insufficient_privilege;end if;
   end if;
   if e.closed_at is not null or e.claimed_at is null then raise insufficient_privilege;end if;
  end if;
  select coalesce(max(seq),0) into v from authority_enrolment_private.registration_events where enrolment_id=(item->>'id')::uuid;
  select action into pending from authority_enrolment_private.registration_events where enrolment_id=(item->>'id')::uuid
    and action in ('apply','renew','approve','conditional') order by seq desc limit 1;
  if pending in ('approve','conditional') then pending:=null;end if;
  select action,valid_until into outcome,expiry from authority_enrolment_private.registration_events
    where enrolment_id=(item->>'id')::uuid and action in ('approve','conditional') order by seq desc limit 1;
  select action,deadline into intervention,followup from authority_enrolment_private.registration_events
    where enrolment_id=(item->>'id')::uuid and action in ('intervene','respond','resolve') order by seq desc limit 1;
  if intervention='resolve' then intervention:=null;end if;
  select st.phase,st.check_due into phase,check_due
   from authority_enrolment_private.registration_state((item->>'id')::uuid,today) st;
  select (settings->>'days')::int,(settings->>'grace')::int into check_days,grace_days
   from authority_enrolment_private.workflow_rules where authority_id=(item->>'authority_id')::uuid
   order by revision desc limit 1;
  grace_days:=coalesce(grace_days,7);
  if p_action='list' then
   result:=result||jsonb_build_array(jsonb_build_object('id',item->>'id','name',item->>'learner_label',
    'authority',item->>'authority_name','invited',item->>'status'='invited','version',v,
    'phase',phase,'check_due',check_due,
    'escalated',phase='open' and coalesce(least(check_due,
     case when intervention='intervene' then followup end,expiry)+grace_days<=today,false),
    'pending',pending,'outcome',outcome,'expiry',expiry,'intervention',intervention,'deadline',followup));
   continue;
  end if;
  if p_action<>'read' then
   if (p_action in ('apply','renew','respond') and who<>'guardian')
     or (p_action in ('approve','conditional','verify','suspend','resume','close','reopen') and who<>'registrar')
     or (p_action in ('intervene','resolve') and who='guardian') then raise insufficient_privilege;end if;
   if p_expected is distinct from v then raise exception using errcode='PT409';end if;
   if p_message is null or length(p_message)>2400 or p_message!~'[^[:space:]]' then raise invalid_parameter_value;end if;
   if p_action in ('approve','conditional','intervene') then
    if p_date is null or not isfinite(p_date) or p_date<=today or p_date>date '9999-12-31' then raise invalid_parameter_value;end if;
   elsif p_date is not null then raise invalid_parameter_value;end if;
   if p_action='conditional' then
    if p_conditions is null or length(p_conditions)>1200 or p_conditions!~'[^[:space:]]' then raise invalid_parameter_value;end if;
   elsif p_conditions is not null then raise invalid_parameter_value;end if;
   if (p_action='apply' and v<>0)
      or (p_action='renew' and (expiry is null or pending is not null))
      or (p_action in ('approve','conditional') and (pending is null or intervention is not null or p_date<=expiry))
      or (p_action='intervene' and (v=0 or intervention is not null))
      or (p_action='respond' and intervention is distinct from 'intervene')
      or (p_action='resolve' and intervention is null) then raise exception using errcode='PT409';end if;
   if not authority_enrolment_private.lifecycle_allowed(phase,p_action,v>0,check_due is not null,intervention is not null)
     then raise exception using errcode='PT409',message='Registration state changed or outstanding work remains.';end if;
   if p_action='conditional' and check_days is null then
    select (policy->>'days')::int into check_days from authority_enrolment_private.frameworks
     where authority_id=e.authority_id order by revision desc limit 1;
   end if;
   if p_action='apply' then
    select revision into policy_version from authority_enrolment_private.registration_checks where enrolment_id=p_id;
   elsif p_action='renew' then
    select case when policy is not null then revision end into policy_version from authority_enrolment_private.frameworks
     where authority_id=e.authority_id order by revision desc limit 1;
   else
    select framework into policy_version from authority_enrolment_private.registration_events where enrolment_id=p_id order by seq desc limit 1;
   end if;
   insert into authority_enrolment_private.registration_events(enrolment_id,seq,action,actor,capacity,message,
     conditions,deadline,valid_until,framework,authority_name,learner)
    values(p_id,v+1,p_action,auth.uid(),who,btrim(p_message),btrim(p_conditions),
      case when p_action='conditional' then least(p_date,today+coalesce(check_days,14)) when p_action='intervene' then p_date when p_action='respond' then followup end,
      case when p_action in ('approve','conditional') then p_date end,policy_version,item->>'authority_name',e.learner_label);
  end if;
  select coalesce(jsonb_agg((to_jsonb(h)-'actor'-'enrolment_id')||
   case when who='registrar' then jsonb_build_object('actor',h.actor) else '{}'::jsonb end order by seq desc),'[]')
   into history from authority_enrolment_private.registration_events h where enrolment_id=p_id;
  return jsonb_build_object('history',history,'role',who,'reference',p_id);
 end loop;
 if p_id is not null then raise insufficient_privilege;end if;
 return jsonb_build_object('items',result,'today',today,'role',who);
end $$;

create or replace function public.authority_workflow(p_authority_id uuid,p_expected integer default null,p_settings jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 registrar boolean; rev integer; rules jsonb; framework jsonb; k text;
 today date:=(now() at time zone 'UTC')::date;
 months integer; days integer; grace integer; lead_days integer; tasks jsonb;
begin
 perform authority_enrolment_private.require_admin(p_authority_id);
 select is_registrar into registrar from authority_enrolment_private.staff
 where authority_id=p_authority_id and user_id=auth.uid() and active;
 if registrar is null then raise insufficient_privilege;end if;
 if p_settings is not null then
   if not registrar then raise insufficient_privilege;end if;
   if jsonb_typeof(p_settings)<>'object' or octet_length(p_settings::text)>200 or
     p_settings-array['months','days','grace','lead']<>'{}'::jsonb then raise invalid_parameter_value;end if;
   foreach k in array array['months','days','grace','lead'] loop
     if jsonb_typeof(p_settings->k) is distinct from 'number' or (p_settings->>k)!~'^[1-9][0-9]{0,2}$'
       or (p_settings->>k)::integer>(case when k='months' then 36 else 365 end)
       then raise invalid_parameter_value;end if;
   end loop;
   perform pg_advisory_xact_lock(hashtextextended('workflow:'||p_authority_id::text,0));
 end if;
 select revision,settings into rev,rules from authority_enrolment_private.workflow_rules
 where authority_id=p_authority_id order by revision desc limit 1;
 rev:=coalesce(rev,0);
 if p_settings is not null then
   if rev is distinct from p_expected then raise exception using errcode='PT409';end if;
   rev:=rev+1; rules:=p_settings;
   insert into authority_enrolment_private.workflow_rules(authority_id,revision,settings,changed_by)
   values(p_authority_id,rev,rules,auth.uid());
 end if;
 select policy into framework from authority_enrolment_private.frameworks
 where authority_id=p_authority_id order by revision desc limit 1;
 months:=coalesce((rules->>'months')::int,case when framework->>'cycle'='term' then 3 else 12 end);
 days:=coalesce((rules->>'days')::int,(framework->>'days')::int,14);
 grace:=coalesce((rules->>'grace')::int,7);
 lead_days:=coalesce((rules->>'lead')::int,30);

 with cases as materialized (
   select st.phase,st.check_due,m.id,m.learner_label,m.can_review,(e.claimed_at at time zone 'UTC')::date accepted,
     r.action review,(r.occurred_at at time zone 'UTC')::date reviewed,(r.data->>'due')::date evidence_due,
     a.action application,d.valid_until expiry,i.action intervention,i.deadline,
     v.action visit,(v.starts at time zone 'UTC')::date appointment,(v.details->>'due')::date followup
   from jsonb_to_recordset(public.authority_my_workspaces()->'managed_enrolments')
     m(id uuid,authority_id uuid,learner_label text,status text,can_review boolean)
   join authority_enrolment_private.enrolments e on e.id=m.id
   cross join lateral authority_enrolment_private.registration_state(m.id,today) st
   left join lateral (select action,occurred_at,data from authority_enrolment_private.review_events
     where enrolment_id=m.id order by revision desc limit 1) r on true
   left join lateral (select action from authority_enrolment_private.registration_events
     where enrolment_id=m.id and action in ('apply','renew','approve','conditional') order by seq desc limit 1) a on true
   left join lateral (select valid_until from authority_enrolment_private.registration_events
     where enrolment_id=m.id and action in ('approve','conditional') order by seq desc limit 1) d on true
   left join lateral (select action,deadline from authority_enrolment_private.registration_events
     where enrolment_id=m.id and action in ('intervene','respond','resolve') order by seq desc limit 1) i on true
   left join lateral (select action,starts,details from authority_enrolment_private.visit_events
     where enrolment_id=m.id order by revision desc limit 1) v on true
   where m.authority_id=p_authority_id and m.status='active' and (m.can_review or registrar)
 ), work as (
   select c.*,t.*,coalesce(t.due+grace<=today,false) escalated
   from cases c cross join lateral (
     select 'cycle' kind,coalesce((reviewed+make_interval(months=>months))::date,accepted) due,null::date target
     where (review is null or review='record') and not exists (
       select 1 from authority_enrolment_private.plans where enrolment_id=c.id and cancelled_at is null and issued is null)
     union all select 'planned',p.opens,p.due from authority_enrolment_private.plans p
       where p.enrolment_id=c.id and p.cancelled_at is null and p.issued is null
     union all select 'evidence',evidence_due,null where review='request'
     union all select 'assess',reviewed+days,null where review in ('submit','reply')
     union all select 'clarify',reviewed+days,null where review='question'
     union all select 'visit',appointment,null where visit in ('schedule','move','follow')
     union all select 'follow',followup,null where followup is not null
     union all select 'intervention',deadline,null where phase='open' and intervention='intervene'
     union all select 'response',null,null where phase='open' and intervention='respond'
     union all select 'prepare',expiry,null where phase='open' and expiry<=today+lead_days and application in ('approve','conditional')
     union all select 'condition',check_due,null where phase='open' and check_due is not null
     union all select 'suspended',null,null where phase='suspended' and registrar
     union all select application,expiry,null where phase='open' and registrar and application in ('apply','renew')
       and coalesce(intervention,'resolve')='resolve'
   ) t
 )
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',learner_label,'mine',can_review,
   'kind',kind,'due',due,'escalated',escalated,'target',case when kind='cycle' then greatest(today,due)+days else target end,
   'checks',case when kind='prepare' and can_review then jsonb_build_object(
     'reviewed',coalesce(review='record',false),'plan',followup is not null,
     'intervention',coalesce(intervention in ('intervene','respond'),false),'conditional',application='conditional') end)
   order by escalated desc,coalesce(due,today),learner_label,id,kind),'[]'::jsonb)
 into tasks from work where can_review or (registrar and (escalated or kind in ('apply','renew','prepare','intervention','response','condition','suspended')));
 return jsonb_build_object('registrar',registrar,'today',today,'revision',rev,'tasks',tasks,
   'settings',jsonb_build_object('months',months,'days',days,'grace',grace,'lead',lead_days));
end $$;

create or replace function public.authority_reporting(p_authority_id uuid)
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
   join authority_enrolment_private.general_enrolments e on e.id=c.id and e.authority_id=p_authority_id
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
     st.phase,st.check_due,d.action as decision,
     case when st.phase='open' then d.valid_until-p.cutoff end as days,
     case when st.phase='open' then a.action end as application,
     case when st.phase='open' then x.action end as intervention,x.deadline
   from periods p join files f on f.opened<=p.cutoff
   cross join lateral authority_enrolment_private.registration_state(f.id,p.cutoff) st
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
     count(*) as files,
     count(*) filter(where phase='suspended') as suspended,
     count(*) filter(where phase='closed') as registration_closed,
     count(*) filter(where phase='open' and check_due is not null) as checks_open,
     count(*) filter(where phase='open' and check_due<today) as checks_late,count(*) filter(where review in ('submit','reply')) as ready,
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
 select jsonb_build_object('pilot',authority_enrolment_private.tas_summary(p_authority_id),'today',today,'rows',(select jsonb_agg(t order by kind,files desc,label) from totals t),
   'trend',(select jsonb_agg(h order by cutoff) from trend h)) from roster
 );
end $$;
