-- Internal support decisions. No family notices, sanctions or registration changes.
create table authority_enrolment_private.monitor_settings(
 authority_id uuid references authority_enrolment_private.organisations, revision int check(revision>0),
 settings jsonb not null, actor uuid not null, recorded_at timestamptz not null default clock_timestamp(),
 primary key(authority_id,revision)
);
create table authority_enrolment_private.support_events(
 enrolment_id uuid references authority_enrolment_private.enrolments, seq int check(seq>0),
 actor uuid not null, capacity text not null check(capacity in ('officer','registrar')),
 stage text not null check(stage in ('watch','support','refer','resolve')),
 reason text not null check(length(btrim(reason)) between 8 and 800 and reason ~ '[^[:space:]]'),
 follow_up date, recorded_at timestamptz not null default clock_timestamp(),
 snapshot jsonb not null, primary key(enrolment_id,seq),
 check((stage='resolve')=(follow_up is null))
);
alter table authority_enrolment_private.monitor_settings enable row level security;
alter table authority_enrolment_private.support_events enable row level security;
revoke all on authority_enrolment_private.monitor_settings,authority_enrolment_private.support_events
 from public,anon,authenticated,service_role;
create trigger keep_monitor_settings before update or delete or truncate on authority_enrolment_private.monitor_settings
 for each statement execute function authority_enrolment_private.reject_evidence_change();
create trigger keep_support_events before update or delete or truncate on authority_enrolment_private.support_events
 for each statement execute function authority_enrolment_private.reject_evidence_change();
create trigger general_only before insert on authority_enrolment_private.support_events
 for each row execute function authority_enrolment_private.require_general_case();
create function authority_enrolment_private.protect_support_route() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 perform 1 from authority_enrolment_private.enrolments where id=new.enrolment_id for update;
 if exists(select from authority_enrolment_private.support_events where enrolment_id=new.enrolment_id)
 then raise exception using errcode='PT409';end if;
 return new;
end $$;
create trigger check_support_route before insert on authority_enrolment_private.tas_routes
 for each row execute function authority_enrolment_private.protect_support_route();

create function authority_enrolment_private.monitor_valid(s jsonb) returns boolean
language sql immutable set search_path='' as $$
 select case when jsonb_typeof(s)='object' then
  s-array['warning','occurrences','window','capacity']='{}' and s ?& array['warning','occurrences','window','capacity']
  and not exists(select from jsonb_each(s) x where case
   when jsonb_typeof(value)<>'number' or value::text !~ '^[1-9][0-9]{0,3}$' then true
   when key='warning' then value::int>90
   when key='occurrences' then value::int not between 2 and 12
   when key='window' then value::int not between 30 and 730
   else value::int>1000 end) else false end
$$;
alter table authority_enrolment_private.monitor_settings add check(authority_enrolment_private.monitor_valid(settings));

-- Each reason remains separate. Dates use UTC except for the mapped pathway clock.
create function authority_enrolment_private.monitor_facts(eid uuid,day_at date,settings jsonb,
 map_no int,region text,pack_rev int,local_day date)
returns jsonb language sql stable set search_path='' as $$
 with limits as (
  select (settings->>'warning')::int warning,(settings->>'lead')::int lead_days,
   (settings->>'grace')::int grace,(settings->>'days')::int allowance,
   day_at-(settings->>'window')::int+1 since,(settings->>'occurrences')::int minimum
 ), lifecycle as (select * from authority_enrolment_private.registration_state(eid,day_at)),
 reg as materialized (select seq,action,occurred,valid_until,deadline from authority_enrolment_private.registration_events where enrolment_id=eid),
 application as (select * from reg where action in ('apply','renew','conditional','approve') order by seq desc limit 1),
 expiry as (select valid_until from reg where action in ('approve','conditional') order by seq desc limit 1),
 intervention as (select * from reg where action in ('intervene','respond','resolve') order by seq desc limit 1),
 reviews as materialized (
  select revision,action,(data->>'due')::date due,(occurred_at at time zone 'UTC')::date observed,
   lead((occurred_at at time zone 'UTC')::date) over(order by revision) submitted,
   lead(action) over(order by revision) next_action
  from authority_enrolment_private.review_events where enrolment_id=eid
 ), recent as (select * from reviews order by revision desc limit 1),
 visits as (select revision,action,(details->>'due')::date due from authority_enrolment_private.visit_events
  where enrolment_id=eid order by revision desc limit 1),
 messages as materialized (select id,operation,capacity,target,due from authority_enrolment_private.correspondence
  where enrolment_id=eid and operation='send'),
 pathways as (select distinct on(request_no) request_no,seq,action,details from authority_enrolment_private.pathway_events
  where enrolment_id=eid and mapping=map_no and profile=region and revision=pack_rev order by request_no,seq desc),
 plan as (select seq,stage,follow_up from authority_enrolment_private.support_events where enrolment_id=eid order by seq desc limit 1),
 counts as (
  select 'late_cycles' kind,count(*) n from reviews,limits where action='request' and due between since and day_at-1
   and (next_action is null or (next_action='submit' and submitted>due))
  union all select 'interventions',count(*) from reg,limits where action='intervene' and (occurred at time zone 'UTC')::date between since and day_at
 ), deadlines(kind,due,owner,n) as (
  select 'expiry',valid_until,'registrar',1 from expiry where not exists(select from application where action='renew')
  union all select 'renewal',expiry.valid_until,'registrar',1 from expiry,application where action='renew'
  union all select 'application',(occurred at time zone 'UTC')::date+allowance,'registrar',1 from application,limits where action='apply'
  union all select 'condition',check_due,'registrar',1 from lifecycle where check_due is not null
  union all select 'intervention',deadline,'family',1 from intervention where action='intervene'
  union all select 'response',(occurred at time zone 'UTC')::date+allowance,'officer',1 from intervention,limits where action='respond'
  union all select 'evidence',due,'family',1 from recent where action='request'
  union all select 'assessment',observed+allowance,'officer',1 from recent,limits where action in ('submit','reply')
  union all select 'clarify',observed+allowance,'officer',1 from recent,limits where action='question'
  union all select 'visit',due,'officer',1 from visits where due is not null
  union all select 'message',min(m.due),'family',count(*) from messages m,limits where m.capacity='officer' and m.due<=day_at+warning
   and not exists(select from messages a where a.target=m.id and a.capacity='guardian') having count(*)>0
  union all select 'reassessment',min((details->>'review')::date),'registrar',count(*) from pathways,limits
   where authority_enrolment_private.pathway_status(action,details,local_day) in ('active','review_due')
   and (details->>'review')::date<=local_day+warning having count(*)>0
 ), signals(kind,due,owner,n,priority,days_left) as (
  select kind,due,owner,n,case when delta<=-grace then 3 when delta<=0 then 2 else 1 end,delta
  from deadlines,limits,lifecycle,
   lateral (select due-case when kind='reassessment' then local_day else day_at end delta) diff
  where phase='open' and (kind in ('intervention','response') or delta<=case when kind in ('expiry','renewal') then lead_days else warning end)
  union all select kind,null,'officer',n,2,null from counts,limits,lifecycle where phase='open' and n>=minimum
  union all select 'suspended',null,'registrar',1,2,null from lifecycle where phase='suspended'
  union all select 'plan',follow_up,case when stage='refer' then 'registrar' else 'officer' end,1,
   case when stage='refer' or follow_up<=day_at-grace then 3 when follow_up<=day_at then 2 else 1 end,follow_up-day_at
    from plan,limits where stage<>'resolve'
 )
 select jsonb_build_object('phase',(select phase from lifecycle),'stage',coalesce((select stage from plan),'none'),
  'next',(select follow_up from plan),'priority',coalesce((select max(priority) from signals),0),
  'signals',coalesce((select jsonb_agg(jsonb_build_object('kind',kind,'due',due,'owner',owner,'count',n,
   'priority',priority,'days',days_left) order by priority desc,days_left,kind) from signals),'[]'),
  'revisions',jsonb_build_array((select max(seq) from reg),(select max(revision) from reviews),
    (select revision from visits),(select count(*) from messages),(select max(seq) from pathways),(select seq from plan)))
$$;

create function authority_enrolment_private.support_actions(stage text,phase text,registrar boolean)
returns text[] language sql immutable set search_path='' as $$
 select case when stage='refer' and not registrar then array[]::text[]
  when phase='closed' then case when stage in ('watch','support','refer') then array['resolve'] else array[]::text[] end
  when stage='refer' then array['support','refer','resolve']
  when stage in ('watch','support') then array['watch','support','refer','resolve']
  else array['watch','support','refer'] end
$$;
revoke all on function authority_enrolment_private.protect_support_route(),
 authority_enrolment_private.monitor_valid(jsonb),authority_enrolment_private.support_actions(text,text,boolean),
 authority_enrolment_private.monitor_facts(uuid,date,jsonb,int,text,int,date)
 from public,anon,authenticated,service_role;

create function public.authority_monitoring(p_authority_id uuid,p_command text default 'list',p_id uuid default null,p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 registrar boolean; policy jsonb; ver int; flow jsonb; members jsonb; team jsonb:='[]'::jsonb;
 day_at date:=(now() at time zone 'UTC')::date; map_no int; region text; pack_rev int; local_day date; tz text;
 item record; facts jsonb; token jsonb; result jsonb; allowed text[]; history jsonb;
 reason_text text:=btrim(p_data->>'reason'); follow_date date; next_seq int; dest uuid;
begin
 if p_command is null or p_command not in ('list','read','settings','watch','support','refer','resolve','allocate')
  or (p_command in ('list','settings'))<>(p_id is null) or jsonb_typeof(p_data) is distinct from 'object'
  or octet_length(p_data::text)>8000 then raise invalid_parameter_value;end if;
 perform authority_enrolment_private.require_admin(p_authority_id);
 select is_registrar into registrar from authority_enrolment_private.staff where authority_id=p_authority_id and user_id=auth.uid() and active;
 if registrar is null or (not registrar and p_command in ('settings','allocate')) then raise insufficient_privilege;end if;
 if p_command not in ('list','read') then
  perform pg_advisory_xact_lock(hashtextextended('monitor:'||p_authority_id::text,0));
  perform pg_advisory_xact_lock(hashtextextended('workflow:'||p_authority_id::text,0));
  perform pg_advisory_xact_lock(hashtextextended('legislation:'||p_authority_id::text,0));
 end if;
 select revision,settings into ver,policy from authority_enrolment_private.monitor_settings
  where authority_id=p_authority_id order by revision desc limit 1;
 ver:=coalesce(ver,0);policy:=coalesce(policy,'{"warning":14,"window":180,"occurrences":2,"capacity":30}');
 if p_command='settings' then
  if (p_data->>'version')::int is distinct from ver then raise exception using errcode='PT409';end if;
  if authority_enrolment_private.monitor_valid(p_data->'settings') is not true then raise invalid_parameter_value;end if;
  insert into authority_enrolment_private.monitor_settings(authority_id,revision,settings,actor)
   values(p_authority_id,ver+1,p_data->'settings',auth.uid());
  return jsonb_build_object('saved',true);
 end if;
 if p_id is not null then
  perform 1 from authority_enrolment_private.enrolments where id=p_id and authority_id=p_authority_id;
  if not found then raise insufficient_privilege;end if;
  perform authority_enrolment_private.lock_case(p_id,false);
 end if;
 members:=public.authority_my_workspaces();
 if (members->>'staff_mfa_required')::boolean is distinct from false then raise insufficient_privilege;end if;
 flow:=public.authority_workflow(p_authority_id);
 policy:=policy||(flow->'settings');
 if registrar then team:=coalesce(public.authority_review_roster(p_authority_id)->'staff','[]');end if;
 select seq,jurisdiction into map_no,region from authority_enrolment_private.legislative_events
  where authority_id=p_authority_id and operation in ('map','clear') order by seq desc limit 1;
 select revision,(now() at time zone zone)::date,zone into pack_rev,local_day,tz from authority_enrolment_private.rule_packs
  where profile=region and (now() at time zone zone)::date between valid_from and valid_until;
 -- Keep list generation set-based. Only individual case reads return support notes.
 if p_id is null then
  with scoped as materialized (
   select e.id,e.learner_label,m.can_review,coalesce(e.assigned_officer_id,e.created_by) officer,
    authority_enrolment_private.monitor_facts(e.id,day_at,policy,map_no,region,pack_rev,local_day) as facts_row
   from jsonb_to_recordset(members->'managed_enrolments') m(id uuid,authority_id uuid,status text,can_review boolean)
   join authority_enrolment_private.general_enrolments e on e.id=m.id and e.authority_id=m.authority_id
   where m.authority_id=p_authority_id and m.status='active' and (m.can_review or registrar)
    and e.closed_at is null and e.claimed_at is not null
    and (registrar or coalesce(e.assigned_officer_id,e.created_by)=auth.uid())
  )
  select coalesce(jsonb_agg((facts_row-'revisions')||jsonb_build_object('id',id,'name',learner_label,
    'mine',can_review,'officer',officer) order by learner_label,id),'[]') into result
  from scoped where facts_row->>'phase'<>'closed' or facts_row->>'stage' in ('watch','support','refer');
 else
 for item in
  select e.id,e.learner_label,coalesce(e.assigned_officer_id,e.created_by) officer,e.assignment_revision,m.can_review
  from jsonb_to_recordset(members->'managed_enrolments') m(id uuid,authority_id uuid,status text,can_review boolean)
  join authority_enrolment_private.general_enrolments e on e.id=m.id and e.authority_id=m.authority_id
  where m.authority_id=p_authority_id and m.status='active' and (m.can_review or registrar)
   and e.id=p_id and e.closed_at is null and e.claimed_at is not null
   and (registrar or coalesce(e.assigned_officer_id,e.created_by)=auth.uid())
  order by e.learner_label,e.id
 loop
  facts:=authority_enrolment_private.monitor_facts(item.id,day_at,policy,map_no,region,pack_rev,local_day);
  if facts->>'phase'='closed' and facts->>'stage' in ('none','resolve') then continue;end if;
   token:=jsonb_build_object('id',p_id,'authority',p_authority_id,'assignment',item.assignment_revision,
    'day',day_at,'local',local_day,'mapping',map_no,'pack',pack_rev,'policy',ver,'workflow',flow->'revision',
    'limits',policy,'revisions',facts->'revisions','phase',facts->'phase');
   allowed:=authority_enrolment_private.support_actions(facts->>'stage',facts->>'phase',registrar);
   if p_command<>'read' then
    if p_data->'token' is distinct from token then raise exception using errcode='PT409';end if;
    if p_command='allocate' then
     dest:=(p_data->>'officer')::uuid;
     if not exists(select from jsonb_array_elements(team) t where t->>'id'=dest::text and t->>'eligible'='true')
     then raise insufficient_privilege;end if;
     return public.authority_reassign_enrolment(p_id,dest,item.assignment_revision);
    end if;
    if not (p_command=any(allowed)) then raise insufficient_privilege;end if;
    if jsonb_typeof(p_data->'reason') is distinct from 'string' or length(reason_text) not between 8 and 800
     or reason_text!~'[^[:space:]]' then raise invalid_parameter_value;end if;
    if p_command<>'resolve' then
     if coalesce(p_data->>'date','')!~'^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$' then raise invalid_parameter_value;end if;
     follow_date:=(p_data->>'date')::date;
     if follow_date not between day_at and day_at+365 then raise invalid_parameter_value;end if;
    end if;
    select coalesce(max(seq),0)+1 into next_seq from authority_enrolment_private.support_events where enrolment_id=p_id;
    insert into authority_enrolment_private.support_events(enrolment_id,seq,actor,capacity,stage,reason,follow_up,snapshot)
     values(p_id,next_seq,auth.uid(),case when registrar then 'registrar' else 'officer' end,p_command,reason_text,
      follow_date,jsonb_build_object('token',token,'signals',facts->'signals'));
    return jsonb_build_object('saved',next_seq);
   end if;
   select coalesce(jsonb_agg(jsonb_build_object('seq',seq,'stage',stage,'reason',reason,'date',follow_up,
    'at',recorded_at,'role',capacity,'signals',snapshot->'signals','actor',case when registrar then actor end) order by seq desc),'[]')
    into history from authority_enrolment_private.support_events where enrolment_id=p_id;
  result:=jsonb_build_array((facts-'revisions')||jsonb_build_object('id',item.id,'name',item.learner_label,
    'mine',item.can_review,'officer',item.officer));
 end loop;
 if token is null then raise insufficient_privilege;end if;
 end if;
 return jsonb_build_object('today',day_at,'zone',tz,'localDay',local_day,'registrar',registrar,'policy',policy,
  'version',ver,'team',team,'cases',result,'token',token,'history',history,'actions',allowed);
end $$;
revoke all on function public.authority_monitoring(uuid,text,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.authority_monitoring(uuid,text,uuid,jsonb) to authenticated;
