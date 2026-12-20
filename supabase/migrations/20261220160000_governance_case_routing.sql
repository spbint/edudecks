-- The route lives as long as the enrolment. Closing, disabling or holding a
-- rehearsal must never reclassify its history as an operational application.
create table authority_enrolment_private.tas_routes(
 enrolment_id uuid primary key references authority_enrolment_private.enrolments(id),
 routed_at timestamptz not null default clock_timestamp()
);
alter table authority_enrolment_private.tas_routes enable row level security;
revoke all on authority_enrolment_private.tas_routes from public,anon,authenticated,service_role;
create trigger keep_route before update or delete or truncate on authority_enrolment_private.tas_routes
 for each statement execute function authority_enrolment_private.reject_evidence_change();

create function authority_enrolment_private.route_tasmania() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and old.enrolment_id is not null and old.enrolment_id is distinct from new.enrolment_id
 then raise exception using errcode='PT409',message='A case route cannot be moved.';end if;
 if new.enrolment_id is null then return new;end if;
 perform 1 from authority_enrolment_private.enrolments where id=new.enrolment_id for update;
 if exists(select from authority_enrolment_private.registration_events where enrolment_id=new.enrolment_id)
  or exists(select from authority_enrolment_private.review_events where enrolment_id=new.enrolment_id)
  or exists(select from authority_enrolment_private.visit_events where enrolment_id=new.enrolment_id)
  or exists(select from authority_enrolment_private.correspondence where enrolment_id=new.enrolment_id)
  or exists(select from authority_enrolment_private.plans where enrolment_id=new.enrolment_id)
 then raise exception using errcode='PT409',message='Existing general case requires reconciliation.';end if;
 insert into authority_enrolment_private.tas_routes(enrolment_id) values(new.enrolment_id) on conflict do nothing;
 return new;
end $$;
revoke all on function authority_enrolment_private.route_tasmania() from public,anon,authenticated,service_role;
create trigger route_intake before insert or update of enrolment_id on authority_enrolment_private.tas_intake
 for each row execute function authority_enrolment_private.route_tasmania();
create trigger route_pilot before insert or update of enrolment_id on authority_enrolment_private.tas_pilot
 for each row execute function authority_enrolment_private.route_tasmania();
-- Apply the same checks to any prior mappings. Stop if reconciliation is needed.
update authority_enrolment_private.tas_intake set enrolment_id=enrolment_id where enrolment_id is not null;
update authority_enrolment_private.tas_pilot set enrolment_id=enrolment_id;

create view authority_enrolment_private.general_enrolments as
 select e.* from authority_enrolment_private.enrolments e
 where not exists(select from authority_enrolment_private.tas_routes t where t.enrolment_id=e.id);
revoke all on authority_enrolment_private.general_enrolments from public,anon,authenticated,service_role;

-- Serialise with routing, including writes based on a stale general workspace.
create function authority_enrolment_private.require_general_case() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 perform 1 from authority_enrolment_private.enrolments where id=new.enrolment_id for update;
 if exists(select from authority_enrolment_private.tas_routes where enrolment_id=new.enrolment_id)
 then raise insufficient_privilege;end if;
 return new;
end $$;
revoke all on function authority_enrolment_private.require_general_case() from public,anon,authenticated,service_role;
do $$
declare tbl text;
begin
 foreach tbl in array array['registration_events','review_events','visit_events','correspondence','plans'] loop
  execute format('create trigger general_only before insert on authority_enrolment_private.%I
   for each row execute function authority_enrolment_private.require_general_case()',tbl);
 end loop;
end $$;

-- One row per case. A draft, supplement or provisional notice cannot set the
-- outcome. The registration event references the same released program version.
create view authority_enrolment_private.tas_register as
 select e.authority_id,e.id,e.claimed_at,e.closed_at,e.expires_at,
  coalesce(latest.version,1) as version,
  notice.details->>'decision' as decision,notice.occurred as released_at,
  recorded.occurred as registered_at,
  case when e.closed_at is not null or i.stopped_at is not null then 'closed'
       when e.claimed_at is null then 'invited'
       when p.enabled is not true then 'disabled'
       else 'active' end as state
 from authority_enrolment_private.tas_routes r
 join authority_enrolment_private.enrolments e on e.id=r.enrolment_id
 left join authority_enrolment_private.tas_intake i on i.enrolment_id=e.id
 left join authority_enrolment_private.tas_pilot p on p.enrolment_id=e.id
 left join lateral (select version from authority_enrolment_private.tas_events
  where enrolment_id=e.id order by seq desc limit 1) latest on true
 left join lateral (select details,occurred,seq from authority_enrolment_private.tas_events
  where enrolment_id=e.id and version=latest.version and action='release' order by seq desc limit 1) notice on true
 left join lateral (select occurred from authority_enrolment_private.tas_events
  where enrolment_id=e.id and version=latest.version and action='register' and seq>notice.seq
   and notice.details->>'decision' in ('approve','conditional') order by seq desc limit 1) recorded on true;
revoke all on authority_enrolment_private.tas_register from public,anon,authenticated,service_role;

-- Used only inside registrar reports. No case labels, email addresses, free text
-- or draft decisions are included. Counts exclude held and conflicted records.
create function authority_enrolment_private.tas_summary(org uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 perform authority_enrolment_private.require_admin(org);
 if not exists(select from authority_enrolment_private.staff where user_id=auth.uid()
    and authority_id=org and active and is_registrar) then raise insufficient_privilege;end if;
 return (
  with scoped as materialized (
   select t.*,(t.state='active' and authority_enrolment_private.tas_role(t.id)='registrar' and
    (exists(select from authority_enrolment_private.tas_intake where enrolment_id=t.id)
     or exists(select from authority_enrolment_private.staff a
      join authority_enrolment_private.tas_pilot p on p.enrolment_id=t.id
      join auth.users u on u.id=a.user_id
      join auth.users c on c.id=p.council_id
      where a.authority_id=org and a.active and not a.is_registrar
      and a.user_id=coalesce(e.assigned_officer_id,e.created_by)
      and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,a.user_id)
      and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now())
      and c.email_confirmed_at is not null and (c.banned_until is null or c.banned_until<=now())
      and exists(select from auth.mfa_factors where user_id=u.id and status='verified')
      and exists(select from auth.mfa_factors where user_id=c.id and status='verified')))) as ready
   from authority_enrolment_private.tas_register t
   join authority_enrolment_private.enrolments e on e.id=t.id
   where t.authority_id=org
   and not exists(select from authority_enrolment_private.review_holds h where h.enrolment_id=t.id)
   and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,auth.uid())
   and (not exists(select from authority_enrolment_private.tas_intake where enrolment_id=t.id)
    or exists(select from authority_enrolment_private.tas_seats where authority_id=org and capacity='registrar' and member=auth.uid()))
  )
  select jsonb_build_object(
   'total',count(*),'closed',count(*) filter(where state='closed'),
   'invited',count(*) filter(where state='invited'),
   'expired',count(*) filter(where state='invited' and expires_at<=now()),
   'blocked',count(*) filter(where state in ('disabled','active') and ready is not true),
   'active',count(*) filter(where ready),
   'pending',count(*) filter(where ready and decision is null),
   'approved',count(*) filter(where ready and decision='approve'),
   'conditional',count(*) filter(where ready and decision='conditional'),
   'refused',count(*) filter(where ready and decision='refuse'),
   'registered',count(*) filter(where ready and registered_at is not null),
   'awaiting',count(*) filter(where ready and decision in ('approve','conditional') and registered_at is null)
  ) from scoped
 );
end $$;
revoke all on function authority_enrolment_private.tas_summary(uuid) from public,anon,authenticated,service_role;

create or replace FUNCTION authority_enrolment_private.live_reviewer(p_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  e authority_enrolment_private.enrolments%rowtype;
  v uuid := auth.uid();
  result text;
begin
  -- All reads and writes recheck the signed-in identity, session and current role.
  select * into e from authority_enrolment_private.general_enrolments where id=p_id and not exists (select 1 from authority_enrolment_private.review_holds hold_row where hold_row.enrolment_id=p_id);
  if e.id is not null and v is not null and e.guardian_user_id is distinct from coalesce(e.assigned_officer_id,e.created_by)
    and authority_enrolment_private.session_live(false)
    and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,coalesce(e.assigned_officer_id,e.created_by))
  then
    if coalesce(e.assigned_officer_id,e.created_by)=v and authority_enrolment_private.staff_has_access(e.authority_id,true)
      then result:='officer';
    elsif authority_enrolment_private.is_active_guardian(p_id)
      and not exists (select 1 from authority_enrolment_private.staff s
                      where s.authority_id=e.authority_id and s.user_id=v and s.active)
      then result:='guardian';
    end if;
  end if;
  if result is null then
    raise exception using errcode='42501',message='Review unavailable.';
  end if;
  return result;
end; $function$
;

create or replace FUNCTION public.authority_review_queue()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', e.id,'learner', e.learner_label, 'authority',o.name,
    'role', case when e.guardian_user_id=auth.uid() then 'guardian' else 'officer' end,
    'state', case when e.closed_at is not null then 'closed'
                  when e.claimed_at is null and recent.action is not null then 'invite'
                  else authority_enrolment_private.review_state(recent.action) end,
    'submitted',exists(select 1 from authority_enrolment_private.review_events h where h.enrolment_id=e.id and h.action='submit'),
    'reviewed',exists(select 1 from authority_enrolment_private.review_events h where h.enrolment_id=e.id and h.action='record'),
    'focus',first_request.data->>'focus','due',first_request.data->>'due')
    order by coalesce(recent.occurred_at,e.created_at) desc, e.id),'[]'::jsonb)
  from authority_enrolment_private.general_enrolments e
  join authority_enrolment_private.organisations o on o.id=e.authority_id
  left join lateral (select data from authority_enrolment_private.review_events where enrolment_id=e.id
    and action='request' order by revision desc limit 1) first_request on true
  left join lateral (select action,occurred_at from authority_enrolment_private.review_events
                      where enrolment_id=e.id order by revision desc limit 1) recent on true
  where auth.uid() is not null and not exists (select 1 from authority_enrolment_private.review_holds hold_row where hold_row.enrolment_id=e.id) and o.verified_at<=now() and o.suspended_at is null
    and ((coalesce(e.assigned_officer_id,e.created_by)=auth.uid()
      and authority_enrolment_private.staff_has_access(e.authority_id,true)
      and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,auth.uid()))
      or (e.guardian_user_id=auth.uid() and authority_enrolment_private.is_active_guardian(e.id)
          and not exists(select 1 from authority_enrolment_private.staff s
              where s.authority_id=e.authority_id and s.user_id=auth.uid() and s.active)));
$function$
;

create or replace FUNCTION public.authority_review_roster(p_authority_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 perform authority_enrolment_private.require_admin(p_authority_id);
 if not exists(select 1 from authority_enrolment_private.staff where authority_id=p_authority_id and user_id=auth.uid() and active and is_registrar) then raise insufficient_privilege;end if;
 return jsonb_build_object('staff',(select jsonb_agg(jsonb_build_object('id',s.user_id,'name',u.email,'eligible',
   s.user_id<>auth.uid() and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now()) and
   exists(select 1 from auth.mfa_factors f where f.user_id=s.user_id and f.status='verified')))
   from authority_enrolment_private.staff s join auth.users u on u.id=s.user_id where s.active and s.authority_id=p_authority_id),
   'cases',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'name',e.learner_label,'officer',coalesce(e.assigned_officer_id,e.created_by),
      'version',e.assignment_revision,'state',case when e.claimed_at is null then 'invite' else authority_enrolment_private.review_state(last_event.action) end))
   from authority_enrolment_private.general_enrolments e left join lateral(select action from authority_enrolment_private.review_events where enrolment_id=e.id order by revision desc limit 1) last_event on true
   where e.authority_id=p_authority_id and not exists (select 1 from authority_enrolment_private.review_holds hold_row where hold_row.enrolment_id=e.id) and e.closed_at is null and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,auth.uid())),'[]'::jsonb));
end; $function$
;

create or replace FUNCTION public.authority_review_dispatch(p_key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare x record; prev authority_enrolment_private.review_events; payload jsonb;
begin
 if p_key is null then
   for x in select p.* from authority_enrolment_private.plans p join authority_enrolment_private.general_enrolments e on e.id=p.enrolment_id
     join authority_enrolment_private.organisations o on o.id=e.authority_id and o.verified_at<=now() and o.suspended_at is null
     join authority_enrolment_private.staff s on s.user_id=p.officer and s.authority_id=e.authority_id and s.active
     join auth.users u on u.id=s.user_id and u.email_confirmed_at is not null and coalesce(u.banned_until,now())<=now()
     where p.opens<=current_date and p.due>current_date and p.cancelled_at is null and p.issued is null
       and e.closed_at is null and not exists (select 1 from authority_enrolment_private.review_holds hold_row where hold_row.enrolment_id=e.id) and e.claimed_at is not null and p.officer=coalesce(e.assigned_officer_id,e.created_by)
       and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,p.officer)
       and exists(select 1 from auth.mfa_factors f where f.user_id=p.officer and f.status='verified')
     order by p.opens for update of e,p skip locked loop
     select * into prev from authority_enrolment_private.review_events where enrolment_id=x.enrolment_id order by revision desc limit 1;
     if prev.action is null or prev.action='record' then
       payload:=jsonb_build_object('focus',x.focus,'prompt',x.prompt,'due',x.due);
       insert into authority_enrolment_private.review_events(enrolment_id,revision,actor,actor_kind,action,data,request_key)
         values(x.enrolment_id,coalesce(prev.revision,0)+1,x.officer,'officer','request',payload,x.id);
       update authority_enrolment_private.plans set issued=coalesce(prev.revision,0)+1 where id=x.id;
     end if;
   end loop;
   insert into authority_enrolment_private.alerts(enrolment_id,revision,kind)
   select r.enrolment_id,r.revision,k.kind from authority_enrolment_private.review_events r
    cross join lateral (values ('reminder', (r.data->>'due')::date between current_date and current_date+3),
      ('overdue',(r.data->>'due')::date<current_date),('escalation',(r.data->>'due')::date<current_date)) k(kind,needed)
    where r.action='request' and not exists (select 1 from authority_enrolment_private.review_holds hold_row where hold_row.enrolment_id=r.enrolment_id) and k.needed and not exists(select 1 from authority_enrolment_private.review_events later where later.enrolment_id=r.enrolment_id and later.revision>r.revision)
   on conflict do nothing;
 end if;
 with batch as (
   select a.id,u.email from authority_enrolment_private.alerts a join authority_enrolment_private.review_events ev using(enrolment_id,revision)
   join authority_enrolment_private.general_enrolments e on e.id=a.enrolment_id and e.closed_at is null and not exists (select 1 from authority_enrolment_private.review_holds hold_row where hold_row.enrolment_id=e.id) and e.claimed_at is not null
   join authority_enrolment_private.organisations o on o.id=e.authority_id and o.verified_at<=now() and o.suspended_at is null
   join authority_enrolment_private.staff s on s.authority_id=e.authority_id and s.user_id=coalesce(e.assigned_officer_id,e.created_by) and s.active
   join auth.users u on u.id=case when a.kind in ('submit','reply','escalation') then s.user_id else e.guardian_user_id end
   where a.accepted is null and a.attempts<5 and a.next_try<=now() and (p_key is null or ev.request_key=p_key)
     and u.email_confirmed_at is not null and coalesce(u.banned_until,now())<=now()
     and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,s.user_id)
     and not exists(select 1 from authority_enrolment_private.staff sg where sg.authority_id=e.authority_id and sg.user_id=e.guardian_user_id and sg.active)
     and ((u.id=e.guardian_user_id and lower(u.email)=lower(e.guardian_email)) or
         (u.id=s.user_id and exists(select 1 from auth.mfa_factors f where f.user_id=s.user_id and f.status='verified')))
     and (a.kind='record' or not exists(select 1 from authority_enrolment_private.review_events later where later.enrolment_id=a.enrolment_id and later.revision>a.revision))
     and (a.kind<>'reminder' or (ev.data->>'due')::date>=current_date)
   order by a.next_try limit 15 for update of a skip locked
 ), claimed as (
   update authority_enrolment_private.alerts a set attempts=attempts+1,next_try=now()+interval '15 minutes' from batch b where a.id=b.id
   returning a.id,a.kind,b.email)
 select coalesce(jsonb_agg(claimed),'[]'::jsonb) into payload from claimed; return payload;
end; $function$
;

create or replace FUNCTION public.authority_my_workspaces()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with my_staff as materialized (
    select o.id,o.name,s.is_registrar from authority_enrolment_private.staff s
    join authority_enrolment_private.organisations o on o.id=s.authority_id
    join auth.users u on u.id=s.user_id and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until <= now())
    where authority_enrolment_private.session_live(false) and s.user_id=auth.uid() and s.active and o.verified_at <= now() and o.suspended_at is null
  ), offices as (
    select * from my_staff where authority_enrolment_private.session_live(true)
  )
  select jsonb_build_object(
    'tasmania_enrolments',coalesce((
      select jsonb_agg(jsonb_build_object('id',t.id,'learner_label',e.learner_label,'authority_name',o.name,
        'version',t.version,'decision',t.decision,'registered',t.registered_at is not null) order by t.id)
      from authority_enrolment_private.tas_register t
      join authority_enrolment_private.enrolments e on e.id=t.id
      join authority_enrolment_private.organisations o on o.id=e.authority_id
      where e.guardian_user_id=auth.uid() and authority_enrolment_private.tas_role(t.id)='family'
    ),'[]'::jsonb),
    'staff_mfa_required',not authority_enrolment_private.session_live(true) and exists(select 1 from my_staff),
    'authorities',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'is_registrar',is_registrar) order by name,id) from offices),'[]'::jsonb),
    'managed_enrolments',coalesce((
      select jsonb_agg(jsonb_build_object('id',e.id,'authority_id',o.id,'authority_name',o.name,'learner_label',e.learner_label,
          'assignment_revision', e.assignment_revision,
          'can_review',coalesce(e.assigned_officer_id,e.created_by)=auth.uid(),
          'guardian_email',e.guardian_email,'status',case when e.closed_at is not null then 'closed' when e.claimed_at is not null then 'active' else 'invited' end,
          'created_at',e.created_at,'expires_at',e.expires_at) order by e.created_at desc,e.id)
      from authority_enrolment_private.general_enrolments e join offices o on o.id=e.authority_id
      where (coalesce(e.assigned_officer_id,e.created_by)=auth.uid() or o.is_registrar) and not exists (select 1 from authority_enrolment_private.review_holds hold_row where hold_row.enrolment_id=e.id)
        and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,auth.uid())
    ),'[]'::jsonb),
    'guardian_enrolments',coalesce((
      select jsonb_agg(jsonb_build_object('id',e.id,'authority_id',o.id,'authority_name',o.name,
         'learner_label',e.learner_label,'status','active','created_at',e.created_at) order by e.created_at desc,e.id)
      from authority_enrolment_private.general_enrolments e join authority_enrolment_private.organisations o on o.id=e.authority_id
      join auth.users u on u.id=e.guardian_user_id and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until <= now())
      where authority_enrolment_private.is_active_guardian(e.id) and e.guardian_user_id=auth.uid() and e.claimed_at is not null and e.closed_at is null
        and o.verified_at <= now() and o.suspended_at is null
    ),'[]'::jsonb));
$function$
;

create or replace function public.authority_administration(p_authority_id uuid,p_command text default 'read',p_data jsonb default '{}')
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare
 me authority_enrolment_private.staff; target uuid; dest uuid; unit uuid;
 prior authority_enrolment_private.staff; assigned record;
 v_region text; dept text; jurisdiction_name text; area text; wording text;
 batch text:=''; moved int:=0; pending int:=0; version bigint; audit_data jsonb:='{}';
begin
 if p_authority_id is null or p_command is null or jsonb_typeof(p_data) is distinct from 'object' then raise invalid_parameter_value; end if;
 perform authority_enrolment_private.require_admin(p_authority_id);
 if p_command<>'read' then
  perform pg_advisory_xact_lock(hashtextextended('staff:'||p_authority_id::text,0));
 end if;
 select * into me from authority_enrolment_private.staff where user_id=auth.uid() and authority_id=p_authority_id and active;
 if not found or not (me.manages_staff or me.supervises) then raise insufficient_privilege; end if;
 if not me.manages_staff then
  if p_command<>'read' then raise insufficient_privilege; end if;
  return (select jsonb_build_object('scope','team','region',t.region,'department',t.department,
   'staff',count(distinct s.user_id) filter(where s.active),
   'open',count(e.id),'handover',count(e.id) filter(where not s.active))
   from authority_enrolment_private.teams t
   join authority_enrolment_private.staff s on s.authority_id=t.authority_id and s.team_id=t.id
   left join authority_enrolment_private.general_enrolments e on e.authority_id=t.authority_id
    and coalesce(e.assigned_officer_id,e.created_by)=s.user_id and e.closed_at is null
    and not exists(select from authority_enrolment_private.review_holds h where h.enrolment_id=e.id)
    and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,auth.uid())
   where t.id=me.team_id and t.authority_id=p_authority_id group by t.region,t.department);
 end if;
 if p_command<>'read' then
  select coalesce(max(seq),0) into version from authority_enrolment_private.admin_history where authority_id=p_authority_id;
  if (p_data->>'version')::bigint is distinct from version then raise exception using errcode='PT409',message='Refresh the roster.'; end if;
  if p_command='team' then
   v_region:=btrim(p_data->>'region');dept:=btrim(p_data->>'department');
   insert into authority_enrolment_private.teams(authority_id,region,department) values(p_authority_id,v_region,dept) returning id into target;
  elsif p_command='publish' then
   jurisdiction_name:=btrim(p_data->>'jurisdiction');area:=btrim(p_data->>'focus');wording:=btrim(p_data->>'prompt');
   if coalesce(length(jurisdiction_name),0) not between 1 and 100 or coalesce(length(area),0) not between 1 and 80
    or coalesce(length(wording),0) not between 1 and 800 then raise invalid_parameter_value; end if;
   insert into authority_enrolment_private.requirements(authority_id,jurisdiction,focus,prompt,created_by)
    values(p_authority_id,jurisdiction_name,area,wording,auth.uid()) returning id into target;
  elsif p_command in ('activate','assign','suspend','handover') then
   target:=(p_data->>'user')::uuid;
   if target is null or target=auth.uid() then raise insufficient_privilege; end if;
   select * into prior from authority_enrolment_private.staff where user_id=target and authority_id=p_authority_id for update;
   if prior.is_registrar or (prior.user_id is null and p_command<>'activate') then raise insufficient_privilege; end if;
   if p_command in ('activate','assign') then
    unit:=(p_data->>'team')::uuid;
    if unit is null or coalesce(p_data->>'role','') not in ('officer','supervisor') then raise invalid_parameter_value; end if;
    if p_command='activate' then
     if prior.active or exists(select from authority_enrolment_private.enrolments e where e.authority_id=p_authority_id
      and e.closed_at is null and (coalesce(e.assigned_officer_id,e.created_by)=target
       or authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,target))) then raise insufficient_privilege; end if;
     delete from authority_enrolment_private.staff_clearances c where c.user_id=target and c.authority_id=p_authority_id
      and c.expires_at>clock_timestamp() and c.approved_by<>auth.uid()
      and exists(select from auth.users u where u.id=target and u.email_confirmed_at is not null
       and (u.banned_until is null or u.banned_until<=now()))
      and exists(select from auth.mfa_factors f where f.user_id=target and f.status='verified');
     if not found then raise insufficient_privilege; end if;
     if prior.user_id is null then
      insert into authority_enrolment_private.staff(authority_id,user_id,team_id,supervises)
       values(p_authority_id,target,unit,p_data->>'role'='supervisor');
     end if;
    elsif prior.active is not true then raise insufficient_privilege;
    end if;
    if prior.user_id is not null then
     update authority_enrolment_private.staff set team_id=unit,supervises=p_data->>'role'='supervisor',active=true
       where authority_id=p_authority_id and user_id=target;
    end if;
   else
    if prior.active then
     update authority_enrolment_private.staff set active=false,supervises=false where authority_id=p_authority_id and user_id=target;
     delete from authority_enrolment_private.staff_clearances where authority_id=p_authority_id and user_id=target;
    elsif p_command='suspend' then raise insufficient_privilege; end if;
    if p_command='handover' then
     dest:=(p_data->>'to')::uuid;
     if dest is null or dest in (target,auth.uid()) then raise insufficient_privilege; end if;
     for assigned in select e.id,e.assignment_revision from authority_enrolment_private.general_enrolments e
      where e.authority_id=p_authority_id and coalesce(e.assigned_officer_id,e.created_by)=target
       and e.closed_at is null order by e.id for update loop
      batch:=batch||assigned.id::text||':'||assigned.assignment_revision::text||';';
      perform public.authority_reassign_enrolment(assigned.id,dest,assigned.assignment_revision);
      moved:=moved+1;
      select pending+count(*) into pending from authority_enrolment_private.plans p
       where p.enrolment_id=assigned.id and p.cancelled_at is null and p.issued is null;
     end loop;
     if moved=0 or encode(sha256(convert_to(batch,'UTF8')),'hex') is distinct from p_data->>'batch' or moved is distinct from (p_data->>'count')::int then raise exception using errcode='PT409',message='Workload changed.';end if;
     audit_data:=jsonb_build_object('recipient',dest,'moved',moved,'schedules',pending);
    end if;
   end if;
  else raise invalid_parameter_value; end if;
  insert into authority_enrolment_private.admin_history(authority_id,actor,operation,subject,details)
   values(p_authority_id,auth.uid(),p_command,target,audit_data);
 end if;
 return jsonb_build_object('scope','admin','moved',moved,'pending',pending,
 'version',(select coalesce(max(seq),0) from authority_enrolment_private.admin_history where authority_id=p_authority_id),
 'teams',coalesce((select jsonb_agg(jsonb_build_object('id',id,'region',region,'department',department) order by region,department)
   from authority_enrolment_private.teams where authority_id=p_authority_id),'[]'),
 'staff',coalesce((select jsonb_agg(jsonb_build_object('id',s.user_id,'name',u.email,'active',s.active,
  'protected',s.is_registrar,'team',s.team_id,'role',case when s.supervises then 'supervisor' else 'officer' end,
  'eligible',s.active and s.user_id<>auth.uid() and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now())
   and exists(select from auth.mfa_factors f where f.user_id=s.user_id and f.status='verified'),
  'batch',(select encode(sha256(convert_to(string_agg(e.id::text||':'||e.assignment_revision::text||';','' order by e.id),'UTF8')),'hex')
   from authority_enrolment_private.general_enrolments e where e.authority_id=p_authority_id and e.closed_at is null
    and coalesce(e.assigned_officer_id,e.created_by)=s.user_id and not exists(select from authority_enrolment_private.review_holds h where h.enrolment_id=e.id)
    and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,auth.uid())),
  'open',(select count(*) from authority_enrolment_private.general_enrolments e where e.authority_id=p_authority_id and e.closed_at is null
   and coalesce(e.assigned_officer_id,e.created_by)=s.user_id and not exists(select from authority_enrolment_private.review_holds h where h.enrolment_id=e.id)
   and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,auth.uid()))) order by u.email)
  from authority_enrolment_private.staff s join auth.users u on s.user_id=u.id where s.authority_id=p_authority_id),'[]'),
 'candidates',coalesce((select jsonb_agg(jsonb_build_object('id',c.user_id,'name',u.email) order by u.email)
  from authority_enrolment_private.staff_clearances c join auth.users u on u.id=c.user_id where c.authority_id=p_authority_id
   and c.expires_at>clock_timestamp() and c.approved_by<>auth.uid() and c.user_id<>auth.uid()
   and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now())
   and exists(select from auth.mfa_factors f where f.user_id=u.id and f.status='verified')
   and not exists(select from authority_enrolment_private.staff s where s.authority_id=p_authority_id and s.user_id=u.id and (s.active or s.is_registrar))),'[]'),
 'policies',coalesce((select jsonb_agg(jsonb_build_object('id',id,'jurisdiction',jurisdiction,'focus',focus,'prompt',prompt) order by created_at desc)
  from authority_enrolment_private.requirements where authority_id=p_authority_id),'[]'),
 'history',coalesce((select jsonb_agg(to_jsonb(a) order by a.seq desc) from
 (select h.seq,h.operation,h.occurred_at,u.email as actor,v.email as subject from authority_enrolment_private.admin_history h
 left join auth.users u on u.id=h.actor left join auth.users v on v.id=h.subject and h.operation not in ('team','publish')
 where h.authority_id=p_authority_id order by h.seq desc limit 25) a),'[]'));
end $$;

create or replace function public.authority_reassign_enrolment(p_enrolment_id uuid,p_new_officer_id uuid,p_expected_revision integer)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare
  item authority_enrolment_private.enrolments%rowtype;
  prior uuid;
begin
  item:=authority_enrolment_private.lock_case(p_enrolment_id,true);
   if exists(select from authority_enrolment_private.tas_intake where enrolment_id=p_enrolment_id) then raise insufficient_privilege;end if;
  if item.closed_at is not null then
    raise exception using errcode='42501',message='Assignment unavailable.';
  end if;
  if item.assignment_revision is distinct from p_expected_revision then
    raise exception using errcode='PT409',message='The assignment changed. Refresh the file.';
  end if;
  prior:=coalesce(item.assigned_officer_id,item.created_by);
  perform 1 from authority_enrolment_private.staff s
    join auth.users u on u.id=s.user_id and u.email_confirmed_at is not null
      and (u.banned_until is null or u.banned_until<=now())
    where s.authority_id=item.authority_id and s.user_id=p_new_officer_id and s.active
      and s.user_id<>auth.uid() and s.user_id<>prior
      and not authority_enrolment_private.conflicted(item.guardian_user_id,item.guardian_email,s.user_id)
      and exists(select 1 from auth.mfa_factors f where f.user_id=s.user_id and f.status='verified')
    for share of s,u;
  if not found then
    raise exception using errcode='42501',message='Assignment unavailable.';
  end if;
  update authority_enrolment_private.enrolments
    set assigned_officer_id=p_new_officer_id,assignment_revision=item.assignment_revision+1
    where id=item.id;
  insert into authority_enrolment_private.assignment_events
    (enrolment_id,revision,registrar_id,previous_officer_id,new_officer_id)
    values (item.id,item.assignment_revision+1,auth.uid(),prior,p_new_officer_id);
  return jsonb_build_object('assignment_revision',item.assignment_revision+1);
end;
$$;

create or replace function public.authority_visits(p_authority_id uuid,p_id uuid default null,p_action text default 'list',
 p_expected integer default null,p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 e authority_enrolment_private.enrolments;
 prev authority_enrolment_private.visit_events;
 owner_id uuid; owner_name text; actor_name text; items text[]; answers text[];
 stamp timestamptz; series_id integer; payload jsonb; cases jsonb; open_slot boolean;
begin
 perform authority_enrolment_private.require_admin(p_authority_id);
 if p_action is null or p_action not in ('list','schedule','move','cancel','record','follow','resolve')
   or (p_action='list')<>(p_id is null) then raise invalid_parameter_value;end if;
 if p_id is not null then
   e:=authority_enrolment_private.lock_case(p_id,false);
   if exists(select from authority_enrolment_private.tas_routes where enrolment_id=p_id) then raise insufficient_privilege;end if;
   if e.authority_id is distinct from p_authority_id or e.claimed_at is null or e.closed_at is not null then
    raise insufficient_privilege;end if;
   owner_id:=coalesce(e.assigned_officer_id,e.created_by);
   select u.email into owner_name from authority_enrolment_private.staff s join auth.users u on u.id=s.user_id
    where s.authority_id=p_authority_id and s.user_id=owner_id and s.active and u.email_confirmed_at is not null
    and (u.banned_until is null or u.banned_until<=now())
    and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,s.user_id);
   select email into actor_name from auth.users where id=auth.uid();
   if owner_name is null or (p_action in ('record','resolve') and owner_id<>auth.uid()) then raise insufficient_privilege;end if;
   select * into prev from authority_enrolment_private.visit_events where enrolment_id=p_id order by revision desc limit 1;
   if p_expected is distinct from coalesce(prev.revision,0)
    or (p_data->>'assignment') is distinct from e.assignment_revision::text then raise exception using errcode='PT409';end if;
   open_slot:=coalesce(prev.action in ('schedule','move','follow'),false);
   if not (case
     when p_action='schedule' then prev.action is null or prev.action='resolve' or
       (prev.action in ('record','cancel') and not (prev.details ? 'plan'))
     when p_action in ('move','record') then open_slot
     when p_action='cancel' then open_slot
     else prev.action in ('record','cancel') and prev.details ? 'plan' end) then raise exception using errcode='PT409';end if;
   items:=prev.checklist;stamp:=prev.starts;series_id:=prev.series;
   if p_action in ('schedule','follow','move') then
     if coalesce(p_data->>'starts','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:00[.]000Z$' then raise invalid_parameter_value;end if;
     stamp:=(p_data->>'starts')::timestamptz;
     if stamp<now()-interval '24 hours' or stamp>now()+interval '2 years'
       or (p_action<>'schedule' and stamp<=now()) then raise invalid_parameter_value;end if;
     -- Serialise bookings across cases for one officer. Slots last one hour.
     perform pg_advisory_xact_lock(hashtextextended(owner_id::text,35));
     if exists(select 1 from authority_enrolment_private.enrolments other
       cross join lateral (select action,starts from authority_enrolment_private.visit_events where enrolment_id=other.id
         order by revision desc limit 1) last_visit
       where other.id<>p_id and other.closed_at is null and coalesce(other.assigned_officer_id,other.created_by)=owner_id
        and last_visit.action in ('schedule','move','follow') and abs(extract(epoch from stamp-last_visit.starts))<3600)
      then raise exception using errcode='PT422';end if;
     if p_action<>'move' then
       if jsonb_typeof(p_data->'items') is distinct from 'array' then raise invalid_parameter_value;end if;
       items:=array(select btrim(value) from jsonb_array_elements_text(p_data->'items'));
       if cardinality(items) not between 1 and 15 or exists(select 1 from unnest(items) i
         where i is null or length(i)>300 or i!~'[^[:space:]]') then raise invalid_parameter_value;end if;
     end if;
     if p_action='schedule' then series_id:=p_expected+1;end if;
   end if;
   if p_action='record' then
     if stamp>clock_timestamp() or jsonb_typeof(p_data->'answers') is distinct from 'array' then raise invalid_parameter_value;end if;
     answers:=array(select value from jsonb_array_elements_text(p_data->'answers'));
     if cardinality(answers)<>cardinality(items) or exists(select 1 from unnest(answers) a
        where a is null or a not in ('Observed','Follow up','Not applicable'))
       or coalesce(p_data->>'observations','')!~'[^[:space:]]' or coalesce(p_data->>'evidence','')!~'[^[:space:]]'
       or length(p_data->>'observations')>3000 or length(p_data->>'evidence')>3000 then raise invalid_parameter_value;end if;
     payload:=jsonb_build_object('answers',answers,'observations',p_data->>'observations','evidence',p_data->>'evidence');
     if 'Follow up'=any(answers) or coalesce(p_data->>'plan','')<>'' or coalesce(p_data->>'due','')<>'' then
       if coalesce(p_data->>'plan','')!~'[^[:space:]]' or length(p_data->>'plan')>1800 or
        coalesce(p_data->>'due','')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or (p_data->>'due')::date<(now() at time zone 'UTC')::date
         then raise invalid_parameter_value;end if;
       payload:=payload||jsonb_build_object('plan',p_data->>'plan','due',p_data->>'due');
     end if;
   else
     if coalesce(p_data->>'note','')!~'[^[:space:]]' or length(p_data->>'note')>1200 then raise invalid_parameter_value;end if;
     payload:=jsonb_build_object('note',p_data->>'note');
     if p_action in ('follow','move','cancel') and prev.details ? 'plan' then
       payload:=payload||jsonb_build_object('plan',prev.details->>'plan','due',prev.details->>'due');
     end if;
   end if;
   insert into authority_enrolment_private.visit_events values
     (p_id,p_expected+1,series_id,p_action,auth.uid(),owner_id,actor_name,owner_name,clock_timestamp(),stamp,items,payload);
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',e1.id,'name',e1.learner_label,'assignment',e1.assignment_revision,
   'assigned',coalesce(e1.assigned_officer_id,e1.created_by)=auth.uid(),'owner',u.email,
   'history',coalesce((select jsonb_agg(to_jsonb(v)-'actor'-'officer'-'enrolment_id' order by revision desc)
    from authority_enrolment_private.visit_events v where v.enrolment_id=e1.id),'[]'::jsonb))
    order by e1.learner_label,e1.id),'[]'::jsonb) into cases
 from jsonb_to_recordset(public.authority_my_workspaces()->'managed_enrolments') m(id uuid,status text)
 join authority_enrolment_private.enrolments e1 on e1.id=m.id and e1.authority_id=p_authority_id
 left join authority_enrolment_private.staff s on s.authority_id=e1.authority_id and s.active
  and s.user_id=coalesce(e1.assigned_officer_id,e1.created_by)
 left join auth.users u on u.id=s.user_id and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now())
  and not authority_enrolment_private.conflicted(e1.guardian_user_id,e1.guardian_email,s.user_id)
 where m.status='active';
 return jsonb_build_object('cases',cases,'today',(now() at time zone 'UTC')::date);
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
 select jsonb_build_object('pilot',authority_enrolment_private.tas_summary(p_authority_id),'today',today,'rows',(select jsonb_agg(t order by kind,files desc,label) from totals t),
   'trend',(select jsonb_agg(h order by cutoff) from trend h)) from roster
 );
end $$;

create or replace function public.authority_assurance(p_authority_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 perform authority_enrolment_private.require_admin(p_authority_id);
 if not exists(select from authority_enrolment_private.staff where active and is_registrar
   and authority_id=p_authority_id and user_id=auth.uid()) then raise insufficient_privilege;end if;
 with scope as materialized (
   select id,closed_at,claimed_at,expires_at,coalesce(assigned_officer_id,created_by) owner_id
   from authority_enrolment_private.general_enrolments e
   where e.authority_id=p_authority_id
    and not exists(select from authority_enrolment_private.review_holds h where h.enrolment_id=e.id)
    and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,auth.uid())
 ), roster as (
   select user_id,is_registrar from authority_enrolment_private.staff where authority_id=p_authority_id and active
 ), revisions as (
   select r.revision<=coalesce(b.last_revision,0) legacy,s.digest is null missing,
    not exists(select from authority_enrolment_private.review_audit a
      where a.enrolment_id=r.enrolment_id and a.revision=r.revision and a.activity=r.action
      and a.actor is not distinct from r.actor and a.actor_role is not distinct from r.actor_kind) unmatched
   from scope e join authority_enrolment_private.review_events r on e.id=r.enrolment_id
   left join authority_enrolment_private.integrity_baseline b on b.enrolment_id=r.enrolment_id
   left join authority_enrolment_private.revision_seals s on s.enrolment_id=r.enrolment_id and s.revision=r.revision
 ), reads as (
   select activity from authority_enrolment_private.review_audit a join scope e on e.id=a.enrolment_id
   where occurred_at>=now()-interval '30 days'
 )
 select jsonb_build_object(
  'pilot',authority_enrolment_private.tas_summary(p_authority_id),'at',now(),'staff',(select count(*) from roster),'registrars',(select count(*) from roster where is_registrar),
  'uncovered',(select count(*) from scope e where closed_at is null and claimed_at is not null
    and not exists(select from roster where user_id=e.owner_id)),
  'closed',(select count(*) from scope where closed_at is not null),
  'oldest',(select (min(closed_at) at time zone 'UTC')::date from scope),
  'expired',(select count(*) from scope where closed_at is null and claimed_at is null and expires_at<=now()),
  'legacy',count(*) filter(where legacy),'checked',count(*) filter(where not legacy),
  'missing',count(*) filter(where not legacy and missing),'unmatched',count(*) filter(where not legacy and unmatched),
  'threads',(select count(*) from reads where activity='access_thread'),
  'attachments',(select count(*) from reads where activity='access_message_file'),
  'reviews',(select count(*) from reads where activity='access_read'),
  'evidence',(select count(*) from reads where activity in ('access_files','access_image','access_receipt')),
  'settings',(select count(*) from authority_enrolment_private.workflow_rules where authority_id=p_authority_id)
 ) into result from revisions;
 return result;
end $$;

create or replace function public.authority_tas_cases(p_id uuid default null,p_action text default 'list',p_expected integer default null,p_details jsonb default '{}')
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
   'version',t.version,'decision',t.decision,'registered',t.registered_at is not null,'label',case when s.who='council' then 'Referral '||left(s.id::text,8) else a.learner_label end)
   order by o.name,s.id),'[]') into result
  from scoped s join authority_enrolment_private.enrolments a on a.id=s.id join authority_enrolment_private.tas_register t on t.id=s.id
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
 return jsonb_build_object('id',p_id,
  'decision',(select decision from authority_enrolment_private.tas_register where id=p_id),
  'registered',exists(select from authority_enrolment_private.tas_register where id=p_id and registered_at is not null),'role',capacity_name,'version',v,'revision',n,'actions',allowed,'history',result,
  'expiry',pilot.previous_expiry,'opens',pilot.previous_expiry-105,'closes',pilot.previous_expiry-84,
  'provisional',capacity_name<>'council' and exists(select from authority_enrolment_private.tas_events where enrolment_id=p_id and action='provisional')
   and not exists(select from authority_enrolment_private.tas_events where enrolment_id=p_id and action in ('revoke','release')));
end $$;

create or replace function public.authority_tas_intake(p_command text default 'status',p_expected integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); seat authority_enrolment_private.tas_seats; run authority_enrolment_private.tas_intake;
 org uuid; title text; isreg boolean; actions text[]:=array[]::text[]; summary jsonb; invitation jsonb; stage text;
 folder authority_enrolment_private.enrolments; rev int; eligible bigint; last_step text; total bigint;
begin
 if not authority_enrolment_private.session_live(false) or p_command is null then raise insufficient_privilege;end if;
 select s.authority_id into org from authority_enrolment_private.tas_seats s join auth.users a on lower(btrim(a.email))=s.email
 where a.id=u and a.email_confirmed_at is not null and (a.banned_until is null or a.banned_until<=now())
 and (s.member is null or s.member=u);
 if not found then
  if p_command='status' then return null;end if;
  raise insufficient_privilege;
 end if;
 select * into run from authority_enrolment_private.tas_intake where authority_id=org for update;
 select name into title from authority_enrolment_private.organisations where id=org and verified_at<=now() and suspended_at is null for share;
 if not found then raise insufficient_privilege;end if;
 select s.* into seat from authority_enrolment_private.tas_seats s join auth.users a on lower(btrim(a.email))=s.email
 where a.id=u and a.email_confirmed_at is not null and (a.banned_until is null or a.banned_until<=now())
 and s.authority_id=org and (s.member is null or s.member=u) for update of s;
 if not found then raise insufficient_privilege;end if;
 isreg:=seat.capacity='registrar';
 if not isreg and run.started_at is null then return null;end if;
 if seat.capacity<>'family' and not authority_enrolment_private.session_live(true) then
  if p_command='status' then return jsonb_build_object('mfa',true);end if;
  raise insufficient_privilege;
 end if;
 if isreg then
  perform authority_enrolment_private.require_admin(org);
  if not exists(select from authority_enrolment_private.staff where user_id=u and authority_id=org and active and is_registrar)
   then raise insufficient_privilege;end if;
 elsif exists(select from authority_enrolment_private.staff where user_id=u and authority_id=org and active) then
  raise insufficient_privilege;
 end if;
 if run.enrolment_id is not null then
  select * into folder from authority_enrolment_private.enrolments where id=run.enrolment_id and authority_id=org for update;
  if not found then raise insufficient_privilege;end if;
 end if;
 select count(*) into eligible from authority_enrolment_private.tas_seats s join auth.users a on s.member=a.id
 where s.authority_id=org and s.capacity in ('officer','council') and lower(a.email)=s.email and a.email_confirmed_at is not null
 and (a.banned_until is null or a.banned_until<=now()) and exists(select from auth.mfa_factors where user_id=a.id and status='verified')
 and not exists(select from authority_enrolment_private.staff where authority_id=org and user_id=a.id and active);
 stage:=case when run.stopped_at is not null then 'stopped'
  when run.started_at is null then 'prepared'
  when folder.closed_at is not null or exists(select from authority_enrolment_private.review_holds where enrolment_id=folder.id) then 'blocked'
  when eligible<>2 then 'staff'
  when folder.id is null then 'ready'
  when folder.claimed_at is null then 'invited'
  when not authority_enrolment_private.tas_ready(org) or not exists(select from authority_enrolment_private.tas_pilot where enrolment_id=folder.id and enabled) then 'blocked'
  else 'active' end;
 if isreg and stage<>'stopped' then
  actions:=array['stop'];
  if stage='prepared' then actions:=array['start'];
  elsif stage='ready' then actions:=array['open','stop'];
  elsif stage='invited' then actions:=array['replace','stop'];end if;
 elsif seat.capacity in ('officer','council') and seat.member is null and stage='staff' then actions:=array['accept'];
 end if;
 if p_command<>'status' then
  if not(p_command=any(actions)) then raise insufficient_privilege;end if;
  if p_expected is distinct from run.revision then raise exception using errcode='PT409';end if;
  if p_command in ('start','accept') then
   if not exists(select from auth.mfa_factors where user_id=u and status='verified') then raise insufficient_privilege;end if;
   update authority_enrolment_private.tas_seats set member=u,accepted_at=clock_timestamp()
    where authority_id=org and capacity=seat.capacity and member is null;
   if not found then raise insufficient_privilege;end if;
   if p_command='start' then
    if (select count(*) from authority_enrolment_private.tas_seats where authority_id=org)<>4
     or exists(select from authority_enrolment_private.enrolments where authority_id=org) then raise insufficient_privilege;end if;
    update authority_enrolment_private.tas_intake set started_at=clock_timestamp() where authority_id=org;
   end if;
  elsif p_command='open' then
   if exists(select from authority_enrolment_private.enrolments where authority_id=org)
    or exists(select from authority_enrolment_private.frameworks where authority_id=org and policy is not null)
    then raise exception using errcode='PT409';end if;
   invitation:=public.authority_open_enrolment(org,'Robin Example · fictional',
    (select email from authority_enrolment_private.tas_seats where authority_id=org and capacity='family'),gen_random_uuid());
   folder.id:=(invitation->>'enrolment_id')::uuid;
   update authority_enrolment_private.enrolments set assignment_revision=1,assigned_officer_id=
    (select member from authority_enrolment_private.tas_seats where authority_id=org and capacity='officer') where id=folder.id;
   insert into authority_enrolment_private.assignment_events
    (enrolment_id,revision,registrar_id,previous_officer_id,new_officer_id)
    select id,assignment_revision,u,created_by,assigned_officer_id
    from authority_enrolment_private.enrolments where id=folder.id;
   update authority_enrolment_private.tas_intake set enrolment_id=folder.id where authority_id=org;
  elsif p_command='replace' then
   invitation:=public.authority_reissue_invitation(folder.id);
  elsif p_command='stop' then
   update authority_enrolment_private.tas_intake set stopped_at=clock_timestamp() where authority_id=org;
   update authority_enrolment_private.tas_pilot set enabled=false where enrolment_id=folder.id;
   if folder.id is not null and folder.closed_at is null and stage<>'blocked' then
    perform public.authority_close_enrolment(folder.id);
   end if;
  end if;
  update authority_enrolment_private.tas_intake set revision=revision+1 where authority_id=org returning revision into rev;
  insert into authority_enrolment_private.admin_history(authority_id,actor,operation,subject,details)
   values(org,u,'tas_'||p_command,folder.id,jsonb_build_object('revision',rev,'capacity',seat.capacity));
  return jsonb_build_object('saved',rev,'token',invitation->>'invitation_token');
 end if;
 if isreg then
  select jsonb_object_agg(capacity,accepted_at is not null) into summary from authority_enrolment_private.tas_seats where authority_id=org;
  if stage='active' then
   select count(*),(array_agg(action order by seq desc))[1] into total,last_step from authority_enrolment_private.tas_events where enrolment_id=folder.id;
  end if;
 end if;
 return jsonb_build_object('role',seat.capacity,'authority',title,'revision',run.revision,'actions',actions,
  'stage',case when isreg then stage when stage='stopped' then 'stopped' when seat.member is null then 'pending' else 'joined' end,
  'roster',summary,'count',total,'latest',last_step,'expires',case when isreg then folder.expires_at end);
end $$;
