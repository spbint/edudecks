-- Explicit operator opt-in per fictional enrolment. No default membership or backfill.
create table authority_enrolment_private.tas_pilot(
 enrolment_id uuid primary key references authority_enrolment_private.enrolments(id),
 council_id uuid not null references auth.users(id),
 enabled boolean not null default false,
 previous_expiry date,
 fictional boolean not null check(fictional),
 cleared_at timestamptz not null default now()
);
create index tas_council_lookup on authority_enrolment_private.tas_pilot(council_id);
create table authority_enrolment_private.tas_events(
 enrolment_id uuid not null references authority_enrolment_private.tas_pilot(enrolment_id),
 seq int not null, version int not null, actor uuid not null, capacity text not null,
 action text not null, details jsonb not null, occurred timestamptz not null default clock_timestamp(),
 primary key(enrolment_id,seq)
);
alter table authority_enrolment_private.tas_pilot enable row level security;
alter table authority_enrolment_private.tas_events enable row level security;
revoke all on authority_enrolment_private.tas_pilot,authority_enrolment_private.tas_events from public,anon,authenticated,service_role;
create trigger preserve_tas_events before update or delete or truncate on authority_enrolment_private.tas_events
 for each statement execute function authority_enrolment_private.reject_evidence_change();

create function authority_enrolment_private.tas_role(eid uuid)
returns text language plpgsql stable security definer set search_path='' as $$
declare e authority_enrolment_private.enrolments; reviewer uuid; u uuid:=auth.uid(); reg boolean;
begin
 if not authority_enrolment_private.session_live(false) then return null;end if;
 select * into e from authority_enrolment_private.enrolments where id=eid and claimed_at is not null and closed_at is null;
 if not found or exists(select from authority_enrolment_private.review_holds where enrolment_id=eid)
 or not exists(select from authority_enrolment_private.organisations where id=e.authority_id and verified_at<=now() and suspended_at is null)
 or not exists(select from auth.users where id=u and email_confirmed_at is not null and (banned_until is null or banned_until<=now()))
 then return null;end if;
 select council_id into reviewer from authority_enrolment_private.tas_pilot where enrolment_id=eid and enabled;
 if not found or authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,reviewer)
 or reviewer=coalesce(e.assigned_officer_id,e.created_by)
 or exists(select from authority_enrolment_private.staff where authority_id=e.authority_id and user_id=reviewer and active)
 then return null;end if;
 if u=e.guardian_user_id and authority_enrolment_private.is_active_guardian(eid) then return 'family';end if;
 if not authority_enrolment_private.session_live(true) or authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,u) then return null;end if;
 if reviewer=u then
  if exists(select from authority_enrolment_private.tas_events where enrolment_id=eid and actor=u and capacity<>'council') then return null;end if;
  if (select action from authority_enrolment_private.tas_events where enrolment_id=eid and action<>'revoke' order by seq desc limit 1) in ('refer','report') then return 'council';end if;
  return null;
 end if;
 select is_registrar into reg from authority_enrolment_private.staff where authority_id=e.authority_id and user_id=u and active;
 if not found or exists(select from authority_enrolment_private.tas_events where enrolment_id=eid and actor=u and capacity in ('family','council')) then return null;end if;
 if reg and not exists(select from authority_enrolment_private.tas_events where enrolment_id=eid and actor=u and capacity='officer') then return 'registrar';end if;
 if not reg and coalesce(e.assigned_officer_id,e.created_by)=u and not exists(select from authority_enrolment_private.tas_events where enrolment_id=eid and actor=u and capacity='registrar') then return 'officer';end if;
 return null;
end $$;
revoke all on function authority_enrolment_private.tas_role(uuid) from public,anon,authenticated,service_role;

create function public.authority_tas_cases(p_id uuid default null,p_action text default 'list',p_expected integer default null,p_details jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 e authority_enrolment_private.enrolments; pilot authority_enrolment_private.tas_pilot;
 last_event authority_enrolment_private.tas_events; capacity_name text; result jsonb; allowed text[];
 prev text; v int; n int; k text; keys text[]; payload jsonb; application jsonb;
 today date:=(now() at time zone 'Australia/Hobart')::date;
begin
 if not authority_enrolment_private.session_live(false) then raise insufficient_privilege;end if;
 if p_action='list' and p_id is null then
  if not authority_enrolment_private.session_live(true) and (
    exists(select from authority_enrolment_private.tas_pilot where council_id=auth.uid() and enabled)
    or exists(select from authority_enrolment_private.staff where user_id=auth.uid() and active))
  then return jsonb_build_object('mfa',true);end if;
  with scoped as materialized (
   select p.enrolment_id id,authority_enrolment_private.tas_role(p.enrolment_id) who
   from authority_enrolment_private.tas_pilot p where p.enabled
  )
  select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'role',s.who,'authority',o.name,
   'label',case when s.who='council' then 'Referral '||left(s.id::text,8) else a.learner_label end)
   order by o.name,s.id),'[]') into result
  from scoped s join authority_enrolment_private.enrolments a on a.id=s.id
  join authority_enrolment_private.organisations o on o.id=a.authority_id where s.who is not null;
  return jsonb_build_object('items',result);
 end if;
 if authority_enrolment_private.tas_role(p_id) is null then raise insufficient_privilege;end if;
 select * into pilot from authority_enrolment_private.tas_pilot where enrolment_id=p_id for share;
 select * into e from authority_enrolment_private.enrolments where id=p_id for update;
 perform 1 from authority_enrolment_private.staff where authority_id=e.authority_id and user_id=auth.uid() for share;
 perform 1 from authority_enrolment_private.organisations where id=e.authority_id for share;
 capacity_name:=authority_enrolment_private.tas_role(p_id);
 if capacity_name is null or p_action is null then raise insufficient_privilege;end if;
 select * into last_event from authority_enrolment_private.tas_events where enrolment_id=p_id order by seq desc limit 1;
 n:=coalesce(last_event.seq,0);
 if last_event.action='revoke' then
  select * into last_event from authority_enrolment_private.tas_events where enrolment_id=p_id and seq=n-1;
 end if;
 v:=coalesce(last_event.version,1);prev:=coalesce(last_event.action,'new');
 select details into application from authority_enrolment_private.tas_events where enrolment_id=p_id and action in ('apply','revise') order by seq desc limit 1;
 allowed:=case
  when capacity_name='family' and prev='new' and (pilot.previous_expiry is null or today>=pilot.previous_expiry-105) then array['apply']
  when capacity_name='family' and prev='request' then array['revise']
  when capacity_name='registrar' and prev='apply' and pilot.previous_expiry is not null and
    (last_event.occurred at time zone 'Australia/Hobart')::date>pilot.previous_expiry-84 then array['late']
  when capacity_name='registrar' and prev in ('apply','late') then array['refer','direct']
  when capacity_name='council' and prev='refer' then array['preAdvice']
  when capacity_name='registrar' and prev='preAdvice' then array['provisional','direct']
  when capacity_name='officer' and prev in ('direct','provisional','revise') then array['report']
  when capacity_name='council' and prev='report' then array['advice']
  when capacity_name='registrar' and prev='advice' then array['request','approve','conditional','refuse']
  when capacity_name='registrar' and prev in ('approve','conditional','refuse','draft') then array['draft','release']
  when capacity_name='registrar' and prev='release' and last_event.details->>'decision'<>'refuse' then array['register']
  else array[]::text[] end;
 if capacity_name='registrar' and prev in ('provisional','report','advice','request','revise')
 and exists(select from authority_enrolment_private.tas_events where enrolment_id=p_id and action='provisional')
 and not exists(select from authority_enrolment_private.tas_events where enrolment_id=p_id and action='revoke')
 then allowed:=array_append(allowed,'revoke');end if;
 if p_action<>'read' then
  if p_expected is distinct from n then raise exception using errcode='PT409';end if;
  if not(p_action=any(allowed)) then raise insufficient_privilege;end if;
  if jsonb_typeof(p_details) is distinct from 'object' or octet_length(p_details::text)>32000 then raise invalid_parameter_value;end if;
  keys:=case
   when p_action in ('apply','revise') then array['educators','program','period','background']
   when p_action='report' then array['visit','assessment','other','recommendation']
   when p_action in ('provisional','conditional') then array['reasons','conditions']
   when p_action in ('approve','refuse','late','direct','revoke') then array['reasons']
   when p_action in ('advice','preAdvice') then array['advice']
   when p_action in ('refer','request') then array['request']
   when p_action='draft' then array['supplement']
   else array[]::text[] end;
  if p_details-keys<>'{}' then raise invalid_parameter_value;end if;
  foreach k in array keys loop
   if jsonb_typeof(p_details->k) is distinct from 'string' or (p_details->>k)!~'[^[:space:]]' or length(p_details->>k)>5000 then raise invalid_parameter_value;end if;
  end loop;
  payload:=p_details;
  if p_action='revise' then v:=v+1;end if;
  if p_action in ('approve','conditional','refuse','provisional','revoke','request') then
   payload:=payload||jsonb_build_object('decision',p_action,'educators',application->>'educators','period',application->>'period',
    'notice',case p_action
     when 'approve' then 'The registrar has approved this fictional program.'
     when 'conditional' then 'The registrar has approved this fictional program subject to the conditions below.'
     when 'refuse' then 'The registrar has refused this fictional application.'
     when 'request' then 'Please revise and resubmit this fictional program for a fresh report and review.'
     when 'provisional' then 'Provisional approval has been granted pending full assessment.'
     when 'revoke' then 'Provisional approval has been revoked. Full assessment continues.' end,
    'learner',e.learner_label,'template','TAS-4.3-v1','status',case when p_action in ('approve','conditional','refuse') then 'Draft' else 'Pilot inbox' end);
  elsif p_action='draft' then
   payload:=last_event.details||p_details;
  elsif p_action='release' then
   payload:=last_event.details||jsonb_build_object('status','Pilot inbox');
  end if;
  insert into authority_enrolment_private.tas_events(enrolment_id,seq,version,actor,capacity,action,details)
  values(p_id,n+1,v,auth.uid(),capacity_name,p_action,payload);
  return jsonb_build_object('saved',n+1);
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('seq',seq,'version',version,'role',capacity,'at',occurred,'action',action,
  'details',case when capacity_name='council' and action in ('apply','revise') then details-'educators' else details end) order by seq),'[]')
 into result from authority_enrolment_private.tas_events where enrolment_id=p_id and
  (capacity_name='registrar' or (capacity_name='officer' and action not in ('draft','approve','conditional','refuse'))
   or (capacity_name='family' and action in ('apply','revise','request','provisional','revoke','release'))
   or (capacity_name='council' and version=v and (action in ('apply','revise','report') or (action='refer' and prev='refer'))));
 return jsonb_build_object('id',p_id,'role',capacity_name,'version',v,'revision',n,'actions',allowed,'history',result,
  'expiry',pilot.previous_expiry,'opens',pilot.previous_expiry-105,'closes',pilot.previous_expiry-84,
  'provisional',capacity_name<>'council' and exists(select from authority_enrolment_private.tas_events where enrolment_id=p_id and action='provisional')
   and not exists(select from authority_enrolment_private.tas_events where enrolment_id=p_id and action in ('revoke','release')));
end $$;
revoke all on function public.authority_tas_cases(uuid,text,integer,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.authority_tas_cases(uuid,text,integer,jsonb) to authenticated;
