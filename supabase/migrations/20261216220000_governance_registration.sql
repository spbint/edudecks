-- Registration is separate from evidence decisions. Only explicit events change it.
create table authority_enrolment_private.registration_events (
 enrolment_id uuid not null references authority_enrolment_private.enrolments(id),
 seq integer not null check(seq>0),
 action text not null check(action in ('apply','renew','approve','conditional','intervene','respond','resolve')),
 actor uuid not null, capacity text not null check(capacity in ('guardian','officer','registrar')),
 occurred timestamptz not null default clock_timestamp(),
 message text not null check(length(message) between 1 and 2400),
 conditions text, deadline date, valid_until date, framework integer,
 authority_name text not null, learner text not null,
 primary key(enrolment_id,seq)
);
alter table authority_enrolment_private.registration_events enable row level security;
revoke all on authority_enrolment_private.registration_events from public,anon,authenticated,service_role;

create function public.authority_registration(p_authority_id uuid,p_id uuid default null,p_action text default 'list',
 p_expected integer default null,p_message text default null,p_conditions text default null,p_date date default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 m jsonb; links jsonb; item jsonb; result jsonb:='[]'; history jsonb;
 e authority_enrolment_private.enrolments; who text; registrar boolean:=false;
 v integer; pending text; outcome text; expiry date; intervention text; followup date;
 today date:=(now() at time zone 'UTC')::date; policy_version integer;
begin
 if p_action is null or p_action not in ('list','read','apply','renew','approve','conditional','intervene','respond','resolve')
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
  if p_action='list' then
   result:=result||jsonb_build_array(jsonb_build_object('id',item->>'id','name',item->>'learner_label',
    'authority',item->>'authority_name','invited',item->>'status'='invited','version',v,
    'pending',pending,'outcome',outcome,'expiry',expiry,'intervention',intervention,'deadline',followup));
   continue;
  end if;
  if p_action<>'read' then
   if (p_action in ('apply','renew','respond') and who<>'guardian')
     or (p_action in ('approve','conditional') and who<>'registrar')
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
      case when p_action='intervene' then p_date when p_action='respond' then followup end,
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
revoke all on function public.authority_registration(uuid,uuid,text,integer,text,text,date) from public,anon,authenticated,service_role;
grant execute on function public.authority_registration(uuid,uuid,text,integer,text,text,date) to authenticated;
