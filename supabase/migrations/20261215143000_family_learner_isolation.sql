-- Holds are reversible and preserve all events, receipts, files and original assignments.
create table authority_enrolment_private.review_holds (
 enrolment_id uuid primary key references authority_enrolment_private.enrolments(id),
 held_at timestamptz not null default now(), reason text not null check (btrim(reason)<>'')
);
alter table authority_enrolment_private.review_holds enable row level security;
revoke all on authority_enrolment_private.review_holds from public,anon,authenticated;

CREATE OR REPLACE FUNCTION authority_enrolment_private.live_reviewer(p_id uuid)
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
  select * into e from authority_enrolment_private.enrolments where id=p_id and not exists (select 1 from authority_enrolment_private.review_holds hold_row where hold_row.enrolment_id=p_id);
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

CREATE OR REPLACE FUNCTION authority_enrolment_private.lock_case(p_id uuid, p_registrar_only boolean)
 RETURNS authority_enrolment_private.enrolments
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_org uuid;
  item authority_enrolment_private.enrolments%rowtype;
begin
  select authority_id into v_org from authority_enrolment_private.enrolments where id=p_id;
  perform authority_enrolment_private.require_admin(v_org);
  select e.* into item from authority_enrolment_private.enrolments e
    join authority_enrolment_private.staff s on s.authority_id=e.authority_id and s.user_id=auth.uid()
    where e.id=p_id and not exists (select 1 from authority_enrolment_private.review_holds hold_row where hold_row.enrolment_id=p_id) and e.authority_id=v_org
      and (s.is_registrar or (not p_registrar_only and coalesce(e.assigned_officer_id,e.created_by)=s.user_id))
      and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,s.user_id)
    for update of e;
  if not found or not authority_enrolment_private.session_live(true) then
    raise exception using errcode='42501',message='Authority office access is unavailable.';
  end if;
  return item;
end;
$function$
;

CREATE OR REPLACE FUNCTION authority_enrolment_private.is_active_guardian(p_enrolment_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from authority_enrolment_private.enrolments e
    join authority_enrolment_private.organisations o on o.id=e.authority_id
    join auth.users u on u.id=e.guardian_user_id and u.email_confirmed_at is not null
    where e.id=p_enrolment_id and not exists (select 1 from authority_enrolment_private.review_holds hold_row where hold_row.enrolment_id=e.id) and e.guardian_user_id=auth.uid() and e.claimed_at is not null and e.closed_at is null
      and authority_enrolment_private.session_live(false)
      and auth.uid()<>coalesce(e.assigned_officer_id,e.created_by)
      and not exists (select 1 from authority_enrolment_private.staff s
                      where s.authority_id=e.authority_id and s.user_id=auth.uid() and s.active)
      and (u.banned_until is null or u.banned_until <= now()) and o.verified_at <= now() and o.suspended_at is null
  );
$function$
;

CREATE OR REPLACE FUNCTION authority_enrolment_private.case_metadata_access(p_enrolment_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from authority_enrolment_private.enrolments e
    join authority_enrolment_private.staff s on s.authority_id=e.authority_id and s.user_id=auth.uid()
    where e.id=p_enrolment_id and not exists (select 1 from authority_enrolment_private.review_holds hold_row where hold_row.enrolment_id=e.id) and (coalesce(e.assigned_officer_id,e.created_by)=s.user_id or s.is_registrar)
      and authority_enrolment_private.staff_has_access(e.authority_id,true)
      and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,s.user_id)
  );
$function$
;

CREATE OR REPLACE FUNCTION public.authority_my_workspaces()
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
    'staff_mfa_required',not authority_enrolment_private.session_live(true) and exists(select 1 from my_staff),
    'authorities',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'is_registrar',is_registrar) order by name,id) from offices),'[]'::jsonb),
    'managed_enrolments',coalesce((
      select jsonb_agg(jsonb_build_object('id',e.id,'authority_id',o.id,'authority_name',o.name,'learner_label',e.learner_label,
          'assignment_revision', e.assignment_revision,
          'can_review',coalesce(e.assigned_officer_id,e.created_by)=auth.uid(),
          'guardian_email',e.guardian_email,'status',case when e.closed_at is not null then 'closed' when e.claimed_at is not null then 'active' else 'invited' end,
          'created_at',e.created_at,'expires_at',e.expires_at) order by e.created_at desc,e.id)
      from authority_enrolment_private.enrolments e join offices o on o.id=e.authority_id
      where (coalesce(e.assigned_officer_id,e.created_by)=auth.uid() or o.is_registrar) and not exists (select 1 from authority_enrolment_private.review_holds hold_row where hold_row.enrolment_id=e.id)
        and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,auth.uid())
    ),'[]'::jsonb),
    'guardian_enrolments',coalesce((
      select jsonb_agg(jsonb_build_object('id',e.id,'authority_id',o.id,'authority_name',o.name,
         'learner_label',e.learner_label,'status','active','created_at',e.created_at) order by e.created_at desc,e.id)
      from authority_enrolment_private.enrolments e join authority_enrolment_private.organisations o on o.id=e.authority_id
      join auth.users u on u.id=e.guardian_user_id and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until <= now())
      where authority_enrolment_private.is_active_guardian(e.id) and e.guardian_user_id=auth.uid() and e.claimed_at is not null and e.closed_at is null
        and o.verified_at <= now() and o.suspended_at is null
    ),'[]'::jsonb));
$function$
;

CREATE OR REPLACE FUNCTION public.authority_review_queue()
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
  from authority_enrolment_private.enrolments e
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

CREATE OR REPLACE FUNCTION public.authority_review_roster(p_authority_id uuid)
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
   from authority_enrolment_private.enrolments e left join lateral(select action from authority_enrolment_private.review_events where enrolment_id=e.id order by revision desc limit 1) last_event on true
   where e.authority_id=p_authority_id and not exists (select 1 from authority_enrolment_private.review_holds hold_row where hold_row.enrolment_id=e.id) and e.closed_at is null and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,auth.uid())),'[]'::jsonb));
end; $function$
;

CREATE OR REPLACE FUNCTION public.authority_review_dispatch(p_key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare x record; prev authority_enrolment_private.review_events; payload jsonb;
begin
 if p_key is null then
   for x in select p.* from authority_enrolment_private.plans p join authority_enrolment_private.enrolments e on e.id=p.enrolment_id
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
   join authority_enrolment_private.enrolments e on e.id=a.enrolment_id and e.closed_at is null and not exists (select 1 from authority_enrolment_private.review_holds hold_row where hold_row.enrolment_id=e.id) and e.claimed_at is not null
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

CREATE OR REPLACE FUNCTION public.authority_reserve_signin(p_email text, p_token text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_email text := lower(btrim(p_email));
  v_kind text;
  v_time timestamptz := clock_timestamp();
begin
  if v_email is null or char_length(v_email) not between 3 and 254 then return null; end if;
  if p_token is not null then
    if not authority_enrolment_private.matches(p_token,v_email) then return null; end if;
    if exists (select 1 from auth.users where lower(email)=v_email and banned_until > v_time) then return null; end if;
    if exists (select 1 from auth.users where lower(email)=v_email and email_confirmed_at is not null) then
      v_kind := 'existing';
    else
      v_kind := 'invite';
    end if;
  elsif exists (
    select 1 from auth.users u
    join authority_enrolment_private.staff s on s.user_id=u.id and s.active
    join authority_enrolment_private.organisations o on o.id=s.authority_id
    where lower(btrim(u.email))=v_email and u.email_confirmed_at is null
      and (u.banned_until is null or u.banned_until <= now())
      and o.verified_at<=now() and o.suspended_at is null
  ) then
    v_kind := 'officer_invite';
  elsif exists (
    select 1 from auth.users u
    where lower(u.email)=v_email and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until <= now()) and (
      exists (select 1 from authority_enrolment_private.staff s join authority_enrolment_private.organisations o on o.id=s.authority_id
        where s.user_id=u.id and s.active and o.verified_at <= now() and o.suspended_at is null)
      or exists (select 1 from authority_enrolment_private.enrolments e join authority_enrolment_private.organisations o on o.id=e.authority_id
        where e.guardian_user_id=u.id and not exists (select 1 from authority_enrolment_private.review_holds hold_row where hold_row.enrolment_id=e.id) and e.claimed_at is not null and e.closed_at is null and o.verified_at <= now() and o.suspended_at is null)
    )
  ) then v_kind := 'existing';
  else return null;
  end if;

  delete from authority_enrolment_private.mail_dispatch where email_digest in (
    select email_digest from authority_enrolment_private.mail_dispatch where reserved_at < v_time - interval '1 day'
    order by reserved_at limit 50 for update skip locked
  );
  insert into authority_enrolment_private.mail_dispatch as d(email_digest,reserved_at)
    values (sha256(convert_to(v_email,'UTF8')),v_time)
    on conflict(email_digest) do update set reserved_at=excluded.reserved_at
      where d.reserved_at <= excluded.reserved_at - interval '60 seconds';
  if not found then return null; end if;
  return v_kind;
end;
$function$
;

-- A proposal grants no access. Its random ID binds the independent check to
-- one guardian, household, child, authority and enrolment.
create table authority_enrolment_private.verified_pairings (
 id uuid primary key default gen_random_uuid(),
 enrolment_id uuid not null references authority_enrolment_private.enrolments(id),
 authority_id uuid not null, guardian_id uuid not null, family_id uuid not null, learner_id uuid not null,
 proposed_at timestamptz not null default now(),
 verified_at timestamptz, verified_by uuid, verification_ref text,
 confirmed_at timestamptz, revoked_at timestamptz, revoked_by uuid, end_reason text,
 check(verified_by is distinct from guardian_id),
 check((verified_at is null)=(verified_by is null) and (verified_at is null)=(verification_ref is null)),
 check(confirmed_at is null or verified_at is not null),
 check((revoked_at is null)=(end_reason is null))
);
create unique index one_current_pairing on authority_enrolment_private.verified_pairings(enrolment_id) where revoked_at is null;
alter table authority_enrolment_private.verified_pairings enable row level security;
revoke all on authority_enrolment_private.verified_pairings from public,anon,authenticated;


-- The guardian may preview only the individual selected in their own workspace.
create function public.authority_pairing_preview(p_enrolment uuid,p_family uuid,p_child uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if authority_enrolment_private.live_reviewer(p_enrolment) is distinct from 'guardian' then
  raise exception using errcode='42501',message='Review unavailable.';
 end if;
 select jsonb_build_object('family',coalesce(nullif(btrim(f.display_name),''),'Homeschool family'),
 'learner',concat_ws(' ',l.first_name,l.surname),'registered',e.learner_label,'authority',o.name,
 'status',case when v.id is null then 'available'
 when v.family_id<>f.id or v.learner_id<>l.id then 'unavailable'
 when v.confirmed_at is not null then 'connected'
 when v.verified_at is not null then 'verified' else 'pending' end)
 into result
 from authority_enrolment_private.enrolments e
 join authority_enrolment_private.organisations o on o.id=e.authority_id
 join public.family_members m on m.user_id=e.guardian_user_id and m.role in ('owner','parent')
 join public.family_profiles f on f.id=m.family_id
 join public.learners l on l.family_id=f.id
 left join authority_enrolment_private.verified_pairings v on v.enrolment_id=e.id and v.revoked_at is null
 and (v.confirmed_at is not null or v.proposed_at+interval '168 hours'>now())
 where e.id=p_enrolment and e.guardian_user_id=auth.uid() and e.closed_at is null and e.claimed_at is not null
 and f.id=p_family and l.id=p_child and btrim(l.first_name)<>'' and btrim(l.surname)<>''
 and lower(btrim(l.first_name)||' '||btrim(l.surname))=lower(btrim(e.learner_label))
 and not exists(select from authority_enrolment_private.family_links b where b.enrolment_id=e.id
 and (b.family_id<>f.id or b.learner_id<>l.id or b.guardian_id<>e.guardian_user_id));
 if result is null then raise exception using errcode='PT409',message='Check the registration and selected learner.'; end if;
 return result;
end $$;

-- Return registration metadata only. A registrar cannot browse family profiles.
create function public.authority_pairing_queue(p_authority uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform authority_enrolment_private.require_admin(p_authority);
 if not authority_enrolment_private.session_live(true) or not exists (
 select from authority_enrolment_private.staff where authority_id=p_authority
 and user_id=auth.uid() and active and is_registrar) then raise insufficient_privilege; end if;
 return (select coalesce(jsonb_agg(jsonb_build_object(
 'enrolment',e.id,'proposal',v.id,'name',e.learner_label,
 'status',case when v.confirmed_at is not null then 'connected' when v.verified_at is not null then 'verified' else 'pending' end,
 'expires',case when v.confirmed_at is null then v.proposed_at+interval '168 hours' end
 ) order by v.proposed_at),'[]'::jsonb)
 from authority_enrolment_private.verified_pairings v
 join authority_enrolment_private.enrolments e on e.id=v.enrolment_id and e.authority_id=v.authority_id
 and e.guardian_user_id=v.guardian_id
 where e.authority_id=p_authority and e.closed_at is null and e.claimed_at is not null
 and v.revoked_at is null and (v.confirmed_at is not null or v.proposed_at+interval '168 hours'>now())
 and authority_enrolment_private.case_metadata_access(e.id));
end $$;
revoke all on function public.authority_pairing_preview(uuid,uuid,uuid),public.authority_pairing_queue(uuid) from public,anon,authenticated;
grant execute on function public.authority_pairing_preview(uuid,uuid,uuid),public.authority_pairing_queue(uuid) to authenticated;

create function public.authority_propose_pairing(p_enrolment uuid,p_family uuid,p_child uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare proposal uuid;
begin
 perform 1 from authority_enrolment_private.enrolments where id=p_enrolment and guardian_user_id=auth.uid() for update;
 if not found or authority_enrolment_private.live_reviewer(p_enrolment) is distinct from 'guardian' then
  raise exception using errcode='42501',message='Review unavailable.';
 end if;
 update authority_enrolment_private.verified_pairings set revoked_at=now(),revoked_by=null,end_reason='expired'
 where enrolment_id=p_enrolment and revoked_at is null and confirmed_at is null and proposed_at+interval '168 hours'<=now();
 insert into authority_enrolment_private.verified_pairings(enrolment_id,authority_id,guardian_id,family_id,learner_id)
 select e.id,e.authority_id,e.guardian_user_id,m.family_id,l.id
 from authority_enrolment_private.enrolments e
 join public.family_members m on m.user_id=e.guardian_user_id and m.role in ('owner','parent')
 join public.learners l on l.family_id=m.family_id
 where e.id=p_enrolment and e.closed_at is null and e.claimed_at is not null and e.guardian_user_id=auth.uid()
 and l.id=p_child and m.family_id=p_family and btrim(l.first_name)<>'' and btrim(l.surname)<>''
 and lower(btrim(l.first_name)||' '||btrim(l.surname))=lower(btrim(e.learner_label))
 and not exists(select from authority_enrolment_private.family_links b where b.enrolment_id=e.id
 and (b.family_id<>m.family_id or b.learner_id<>l.id or b.guardian_id<>e.guardian_user_id))
 for share of m,l
 returning id into proposal;
 if proposal is null then raise exception using errcode='PT409',message='Pairing unavailable.'; end if;
 return proposal;
end $$;

-- Registrar verifies an exact proposal using an independent case reference.
-- Never return private profile data to the registrar.
create function public.authority_verify_pairing(p_enrolment uuid,p_proposal uuid,p_reference text)
returns void language plpgsql security definer set search_path='' as $$
declare e authority_enrolment_private.enrolments;
begin
 e:=authority_enrolment_private.lock_case(p_enrolment,true);
 if e.closed_at is not null or e.claimed_at is null or auth.uid()=e.guardian_user_id
 or coalesce(length(btrim(p_reference)),0) not between 1 and 120 then
  raise exception using errcode='42501',message='Verification unavailable.';
 end if;
 update authority_enrolment_private.verified_pairings v
 set verified_at=now(),verified_by=auth.uid(),verification_ref=btrim(p_reference)
 where v.id=p_proposal and v.enrolment_id=e.id and v.authority_id=e.authority_id and v.guardian_id=e.guardian_user_id
 and v.proposed_at+interval '168 hours'>now() and v.revoked_at is null and v.verified_at is null and v.confirmed_at is null
 and exists(select from public.family_members m join public.learners l using(family_id)
 where m.user_id=v.guardian_id and m.role in ('parent','owner') and m.family_id=v.family_id and l.id=v.learner_id);
 if not found then raise exception using errcode='PT409',message='Verification unavailable.'; end if;
end $$;

create function public.authority_revoke_pairing(p_enrolment uuid,p_proposal uuid)
returns void language plpgsql security definer set search_path='' as $$
declare e authority_enrolment_private.enrolments;
begin
 select * into e from authority_enrolment_private.enrolments where id=p_enrolment and guardian_user_id=auth.uid() for update;
 if not found then
  e:=authority_enrolment_private.lock_case(p_enrolment,true);
 elsif authority_enrolment_private.live_reviewer(p_enrolment) is distinct from 'guardian' then
  raise exception using errcode='42501',message='Review unavailable.';
 end if;
 update authority_enrolment_private.verified_pairings v set revoked_at=now(),revoked_by=auth.uid(),
 end_reason=case when v.confirmed_at is not null then 'disconnected' when auth.uid()=v.guardian_id then 'withdrawn' else 'declined' end
 where v.id=p_proposal and v.enrolment_id=e.id and v.authority_id=e.authority_id and v.revoked_at is null;
 if not found then raise exception using errcode='PT409',message='Pairing unavailable.'; end if;
end $$;

revoke all on function public.authority_propose_pairing(uuid,uuid,uuid),public.authority_verify_pairing(uuid,uuid,text),public.authority_revoke_pairing(uuid,uuid) from public,anon,authenticated;
grant execute on function public.authority_propose_pairing(uuid,uuid,uuid),public.authority_verify_pairing(uuid,uuid,text),public.authority_revoke_pairing(uuid,uuid) to authenticated;

create or replace function authority_enrolment_private.paired_child(eid uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if authority_enrolment_private.live_reviewer(eid) is distinct from 'guardian' then
  raise exception using errcode='42501',message='Review unavailable.';
 end if;
 return (select jsonb_build_object('proposal',v.id,'confirmed',v.confirmed_at is not null,'id',l.id,'familyId',f.id,'family',coalesce(nullif(btrim(f.display_name),''),'Homeschool family'),'label',concat_ws(' ',l.first_name,l.surname))
 from authority_enrolment_private.enrolments e
 join authority_enrolment_private.verified_pairings v on v.enrolment_id=e.id and v.guardian_id=e.guardian_user_id and v.authority_id=e.authority_id and v.verified_at is not null and v.revoked_at is null and (v.confirmed_at is not null or v.proposed_at+interval '168 hours'>now())
 join public.family_members m on m.user_id=v.guardian_id and m.family_id=v.family_id and m.role in ('owner','parent')
 join public.family_profiles f on f.id=v.family_id
 join public.learners l on l.family_id=v.family_id and l.id=v.learner_id
 where e.id=eid and e.guardian_user_id=auth.uid() and e.closed_at is null and e.claimed_at is not null
 and btrim(l.first_name)<>'' and btrim(l.surname)<>''
 and lower(btrim(l.first_name)||' '||btrim(l.surname))=lower(btrim(e.learner_label))
 for share of e,v,m,l);
end $$;
revoke all on function authority_enrolment_private.paired_child(uuid) from public,anon,authenticated;

create or replace function public.authority_review_learners(p_enrolment_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare p jsonb:=authority_enrolment_private.paired_child(p_enrolment_id);
begin
 if (p->>'confirmed')::boolean and exists(select 1 from authority_enrolment_private.family_links b where b.enrolment_id=p_enrolment_id
 and b.guardian_id=auth.uid() and b.learner_id=(p->>'id')::uuid and b.family_id=(p->>'familyId')::uuid) then
  return jsonb_build_array(jsonb_build_object('id',p->>'id','label',p->>'label'));
 end if;
 return '[]'::jsonb;
end $$;

-- All import paths must revalidate. Submissions cannot establish links.
create or replace function authority_enrolment_private.confirm_child(eid uuid, child uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 if child is null or child::text is distinct from (public.authority_review_learners(eid)->0->>'id') then
  raise exception using errcode='PT409',message='Check the verified connection.';
 end if;
end $$;

drop function public.authority_review_connection(uuid,text,uuid,uuid,text,text);
create function public.authority_review_connection(p_enrolment_id uuid,
 p_mode text default 'inspect', p_child uuid default null, p_family uuid default null,p_proposal uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare p jsonb; linked boolean;
begin
 perform 1 from authority_enrolment_private.enrolments where id=p_enrolment_id and guardian_user_id=auth.uid() for update;
 if not found then raise exception using errcode='42501',message='Review unavailable.'; end if;
 p:=authority_enrolment_private.paired_child(p_enrolment_id);
 linked:=jsonb_array_length(public.authority_review_learners(p_enrolment_id))=1;
 if not linked and exists(select from authority_enrolment_private.family_links where enrolment_id=p_enrolment_id
 and (guardian_id<>auth.uid() or learner_id<>(p->>'id')::uuid or family_id<>(p->>'familyId')::uuid)) then p:=null; end if;
 if p_mode='inspect' then
  return jsonb_build_object('linked',linked,'candidate',p,'request',(
   select jsonb_build_object('id',v.id,'expires',v.proposed_at+interval '168 hours',
   'status',case when v.revoked_at is not null then v.end_reason
    when v.confirmed_at is not null then 'connected'
    when v.proposed_at+interval '168 hours'<=now() then 'expired'
    when v.verified_at is not null then 'verified' else 'pending' end)
   from authority_enrolment_private.verified_pairings v where v.enrolment_id=p_enrolment_id and v.guardian_id=auth.uid()
   order by v.proposed_at desc,v.revoked_at nulls first limit 1),'families','[]'::jsonb);
 end if;
 if p_mode is distinct from 'connect' or p is null or p_child is null or p_family is null
 or p_proposal::text is distinct from p->>'proposal' or p_child::text is distinct from p->>'id' or p_family::text is distinct from p->>'familyId' then
  raise exception using errcode='PT409',message='Verified pairing required.';
 end if;
 if not linked then
  insert into authority_enrolment_private.family_links(enrolment_id,guardian_id,learner_id,family_id)
  values(p_enrolment_id,auth.uid(),p_child,p_family) on conflict (enrolment_id) do nothing;
  update authority_enrolment_private.verified_pairings set confirmed_at=now()
   where id=p_proposal and enrolment_id=p_enrolment_id and revoked_at is null and verified_at is not null;
  if jsonb_array_length(public.authority_review_learners(p_enrolment_id))<>1 then
   raise exception using errcode='PT409',message='Connection changed.';
  end if;
 end if;
 return jsonb_build_object('linked',true);
end $$;
revoke all on function public.authority_review_connection(uuid,text,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.authority_review_connection(uuid,text,uuid,uuid,uuid) to authenticated;

-- A different sign-in must claim a new enrolment. Reassigning an officer is independent.
create function authority_enrolment_private.guard_claimed_subject()
returns trigger language plpgsql set search_path='' as $$
begin
 if old.claimed_at is not null and
 (new.guardian_user_id is distinct from old.guardian_user_id or
  new.authority_id is distinct from old.authority_id or
  new.claimed_at is distinct from old.claimed_at) then
  raise exception using errcode='PT409',message='A claimed registration cannot be transferred.';
 end if;
 return new;
end $$;
revoke all on function authority_enrolment_private.guard_claimed_subject() from public,anon,authenticated;
create trigger guard_claimed_subject before update on authority_enrolment_private.enrolments
 for each row execute function authority_enrolment_private.guard_claimed_subject();

-- A membership gap requires a new approval even if the same account later returns.
create function authority_enrolment_private.end_membership_pairings()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and new.family_id=old.family_id and new.user_id=old.user_id and new.role in ('owner','parent') then
  return null;
 end if;
 if old.role in ('owner','parent') then
  update authority_enrolment_private.verified_pairings set revoked_at=now(),revoked_by=auth.uid(),end_reason='membership ended'
  where family_id=old.family_id and guardian_id=old.user_id and revoked_at is null;
 end if;
 return null;
end $$;
revoke all on function authority_enrolment_private.end_membership_pairings() from public,anon,authenticated;
create trigger end_membership_pairings after delete or update of role,user_id,family_id on public.family_members
 for each row execute function authority_enrolment_private.end_membership_pairings();

