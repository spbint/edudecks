-- Private fictional authorities only. This migration creates no accounts or staff grants.
create table authority_enrolment_private.tas_intake (
 authority_id uuid primary key references authority_enrolment_private.organisations,
 enrolment_id uuid unique references authority_enrolment_private.enrolments,
 fictional boolean not null check(fictional),
 revision integer not null default 0,
 started_at timestamptz, stopped_at timestamptz
);
create table authority_enrolment_private.tas_seats (
 authority_id uuid not null references authority_enrolment_private.tas_intake,
 capacity text not null check(capacity in ('registrar','officer','family','council')),
 email text not null unique check(email=lower(btrim(email))),
 member uuid unique references auth.users,
 accepted_at timestamptz,
 primary key(authority_id,capacity),
 check ((accepted_at is null)=(member is null))
);
alter table authority_enrolment_private.tas_intake enable row level security;
alter table authority_enrolment_private.tas_seats enable row level security;
revoke all on authority_enrolment_private.tas_intake,authority_enrolment_private.tas_seats from public,anon,authenticated,service_role;

-- Only the previously approved, empty staging organisation can be carried forward.
do $$
begin
 if to_regclass('authority_enrolment_private.tas_rehearsal_roster') is not null then
  insert into authority_enrolment_private.tas_intake(authority_id,fictional)
   select r.authority_id,true from authority_enrolment_private.tas_rehearsal_roster r
   join authority_enrolment_private.organisations o on o.id=r.authority_id
   where o.name='Huon Valley Learning Authority (fictional 4.4 rehearsal)'
    and not exists(select from authority_enrolment_private.enrolments where authority_id=r.authority_id)
   group by r.authority_id having count(distinct r.capacity)=4;
  insert into authority_enrolment_private.tas_seats(authority_id,email,capacity)
   select r.authority_id,r.email,r.capacity from authority_enrolment_private.tas_rehearsal_roster r
   join authority_enrolment_private.tas_intake i using(authority_id);
  update authority_enrolment_private.tas_rehearsal_roster set expires_at=now()
   where authority_id in (select authority_id from authority_enrolment_private.tas_intake);
 end if;
end $$;

create function authority_enrolment_private.tas_ready(org uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select count(*)=4 from authority_enrolment_private.tas_seats s
 join auth.users u on u.id=s.member and lower(btrim(u.email))=s.email
 where s.authority_id=org and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now())
 and (s.capacity='family' or exists(select from auth.mfa_factors f where f.user_id=u.id and status='verified'))
 and case when s.capacity='registrar' then exists(select from authority_enrolment_private.staff a
    where a.authority_id=org and a.user_id=u.id and a.active and a.is_registrar)
 else not exists(select from authority_enrolment_private.staff a where a.authority_id=org and a.user_id=u.id and a.active) end;
$$;
revoke all on function authority_enrolment_private.tas_ready(uuid) from public,anon,authenticated,service_role;

create or replace function authority_enrolment_private.tas_role(eid uuid)
returns text language plpgsql stable security definer set search_path='' as $$
declare e authority_enrolment_private.enrolments; reviewer uuid; u uuid:=auth.uid(); reg boolean; seat text;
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
 if exists(select from authority_enrolment_private.tas_intake where enrolment_id=eid) then
  select s.capacity into seat from authority_enrolment_private.tas_intake i
    join authority_enrolment_private.tas_seats s using(authority_id)
   where i.enrolment_id=eid and i.authority_id=e.authority_id and s.member=u
    and i.stopped_at is null and i.started_at is not null
    and authority_enrolment_private.tas_ready(i.authority_id)
    and exists(select from authority_enrolment_private.tas_seats x where x.authority_id=i.authority_id
     and x.capacity='officer' and x.member=e.assigned_officer_id)
    and exists(select from authority_enrolment_private.tas_seats x where x.authority_id=i.authority_id
     and x.capacity='council' and x.member=reviewer)
    and exists(select from authority_enrolment_private.tas_seats x where x.authority_id=i.authority_id
     and x.capacity='family' and x.member=e.guardian_user_id);
  if not found then return null;end if;
  if seat='officer' and authority_enrolment_private.session_live(true)
   and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,u)
   and not exists(select from authority_enrolment_private.tas_events where enrolment_id=eid and actor=u and capacity<>'officer')
   then return 'officer';end if;
 end if;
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
   select from authority_enrolment_private.tas_seats s join authority_enrolment_private.tas_intake i using(authority_id)
    join authority_enrolment_private.organisations o on o.id=i.authority_id
    where s.email=v_email and i.stopped_at is null and i.started_at is not null
     and o.verified_at<=v_time and o.suspended_at is null
     and (s.member is null or exists(select from auth.users u where u.id=s.member and lower(u.email)=v_email))
  ) then
    if exists(select from auth.users where lower(email)=v_email and banned_until>v_time) then return null;end if;
    v_kind:=case when exists(select from auth.users where lower(email)=v_email and email_confirmed_at is not null)
     then 'existing' else 'officer_invite' end;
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


-- Atomically activate the linked case after the normal invitation and email checks.
create function authority_enrolment_private.tas_accept_family() returns trigger
language plpgsql security definer set search_path='' as $$
declare org uuid;
begin
 select authority_id into org from authority_enrolment_private.tas_intake where enrolment_id=new.id;
 if not found then return new;end if;
 if new.guardian_user_id is distinct from auth.uid() or org<>new.authority_id
 or not exists(select from authority_enrolment_private.tas_intake where authority_id=org and stopped_at is null and started_at is not null)
 or exists(select from authority_enrolment_private.review_holds where enrolment_id=new.id)
 then raise insufficient_privilege;end if;
 update authority_enrolment_private.tas_seats set member=auth.uid(),accepted_at=clock_timestamp()
 where authority_id=org and capacity='family' and email=new.guardian_email and member is null;
 if not found or not authority_enrolment_private.tas_ready(org) then raise insufficient_privilege;end if;
 insert into authority_enrolment_private.tas_pilot(enrolment_id,council_id,enabled,fictional)
 select new.id,member,true,true from authority_enrolment_private.tas_seats where authority_id=org and capacity='council';
 if authority_enrolment_private.tas_role(new.id) is distinct from 'family' then raise insufficient_privilege;end if;
 insert into authority_enrolment_private.admin_history(authority_id,actor,operation,subject,details)
 values(org,auth.uid(),'tas_claim',new.id,'{}');
 return new;
end $$;
revoke all on function authority_enrolment_private.tas_accept_family() from public,anon,authenticated,service_role;
create trigger tas_claim after update of claimed_at on authority_enrolment_private.enrolments
 for each row when (old.claimed_at is null and new.claimed_at is not null)
 execute function authority_enrolment_private.tas_accept_family();

create function public.authority_tas_intake(p_command text default 'status',p_expected integer default null)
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
   update authority_enrolment_private.enrolments set assigned_officer_id=
    (select member from authority_enrolment_private.tas_seats where authority_id=org and capacity='officer') where id=folder.id;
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
revoke all on function public.authority_tas_intake(text,integer) from public,anon,authenticated,service_role;
grant execute on function public.authority_tas_intake(text,integer) to authenticated;
