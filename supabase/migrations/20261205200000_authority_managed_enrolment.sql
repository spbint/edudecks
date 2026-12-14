-- Authority-owned learner files are separate from voluntary family memberships.
-- Partner verification and individual staff assignments are provisioned offline.
begin;

create schema authority_enrolment_private;
revoke all on schema authority_enrolment_private from public, anon, authenticated, service_role;

create table authority_enrolment_private.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 160),
  verified_at timestamptz,
  suspended_at timestamptz,
  created_at timestamptz not null default now()
);

-- Only an operations administrator can add a named staff member to this roster.
create table authority_enrolment_private.staff (
  authority_id uuid not null references authority_enrolment_private.organisations(id),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'administrator' check (role = 'administrator'),
  active boolean not null default true,
  primary key (authority_id, user_id)
);
create index authority_staff_user_idx on authority_enrolment_private.staff(user_id) where active;

create table authority_enrolment_private.enrolments (
  id uuid primary key default gen_random_uuid(),
  authority_id uuid not null references authority_enrolment_private.organisations(id),
  learner_label text not null check (char_length(learner_label) between 1 and 120),
  guardian_email text not null check (char_length(guardian_email) between 3 and 254),
  guardian_user_id uuid references auth.users(id) on delete set null,
  created_by uuid not null,
  request_id uuid not null,
  created_at timestamptz not null default now(),
  invite_digest bytea unique check (octet_length(invite_digest) = 32),
  expires_at timestamptz,
  claimed_at timestamptz,
  closed_at timestamptz,
  closed_by uuid,
  unique (authority_id, created_by, request_id),
  check ((closed_at is null) = (closed_by is null)),
  check ((invite_digest is not null) = (expires_at is not null)),
  check ((invite_digest is not null) = (claimed_at is null and closed_at is null))
);
create index authority_enrolment_org_idx on authority_enrolment_private.enrolments(authority_id, created_at desc);
create index authority_enrolment_guardian_idx on authority_enrolment_private.enrolments(guardian_user_id) where closed_at is null;

create table authority_enrolment_private.events (
  id bigint generated always as identity primary key,
  enrolment_id uuid not null references authority_enrolment_private.enrolments(id),
  actor_user_id uuid not null,
  action text not null check (action in ('opened','reissued','claimed','closed')),
  occurred_at timestamptz not null default clock_timestamp()
);
create index authority_enrolment_events_idx on authority_enrolment_private.events(enrolment_id, id);

-- Shared across server instances. Never retain the supplied login token or email here.
create table authority_enrolment_private.mail_dispatch (
  email_digest bytea primary key,
  reserved_at timestamptz not null
);
create index authority_mail_dispatch_expiry_idx on authority_enrolment_private.mail_dispatch(reserved_at);

alter table authority_enrolment_private.organisations enable row level security;
alter table authority_enrolment_private.staff enable row level security;
alter table authority_enrolment_private.enrolments enable row level security;
alter table authority_enrolment_private.events enable row level security;
alter table authority_enrolment_private.mail_dispatch enable row level security;
revoke all on all tables in schema authority_enrolment_private from public, anon, authenticated, service_role;
revoke all on all sequences in schema authority_enrolment_private from public, anon, authenticated, service_role;

create function authority_enrolment_private.staff_has_access(p_authority_id uuid, p_require_mfa boolean)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from authority_enrolment_private.staff s
    join authority_enrolment_private.organisations o on o.id = s.authority_id
    join auth.users u on u.id = s.user_id and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until <= now())
    where s.authority_id = p_authority_id and s.user_id = auth.uid() and s.active
      and o.verified_at <= now() and o.suspended_at is null
      and (not p_require_mfa or auth.jwt()->>'aal' = 'aal2')
  );
$$;

create function authority_enrolment_private.require_admin(p_authority_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  -- Hold the roster and organisation rows while writing. Deactivation and a
  -- concurrent office action therefore have a defined order.
  perform 1 from authority_enrolment_private.staff s
    join authority_enrolment_private.organisations o on o.id = s.authority_id
    join auth.users u on u.id = s.user_id and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until <= now())
    where s.authority_id = p_authority_id and s.user_id = auth.uid() and s.active
      and o.verified_at <= now() and o.suspended_at is null and auth.jwt()->>'aal' = 'aal2'
    for share of s,o,u;
  if not found then
    raise exception using errcode = '42501', message = 'Authority office access is unavailable.';
  end if;
end;
$$;

create function authority_enrolment_private.new_token() returns text
language sql volatile set search_path = '' as $$
  select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
$$;

create function authority_enrolment_private.matches(p_token text,p_email text)
returns boolean language sql stable security definer set search_path = '' as $$
  select case when p_token ~ '^[0-9a-f]{64}$' and char_length(p_email) between 3 and 254 then exists (
    select 1 from authority_enrolment_private.enrolments e
    join authority_enrolment_private.organisations o on o.id = e.authority_id
    where e.invite_digest = sha256(convert_to(p_token,'UTF8'))
      and e.guardian_email = lower(btrim(p_email)) and e.expires_at > statement_timestamp()
      and e.closed_at is null and e.claimed_at is null
      and o.verified_at <= now() and o.suspended_at is null
  ) else false end;
$$;


create function authority_enrolment_private.is_active_guardian(p_enrolment_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from authority_enrolment_private.enrolments e
    join authority_enrolment_private.organisations o on o.id=e.authority_id
    join auth.users u on u.id=e.guardian_user_id and u.email_confirmed_at is not null
    where e.id=p_enrolment_id and e.guardian_user_id=auth.uid() and e.claimed_at is not null and e.closed_at is null
      and (u.banned_until is null or u.banned_until <= now()) and o.verified_at <= now() and o.suspended_at is null
  );
$$;

-- Defence in depth if read privileges are introduced in a later migration.
-- Invitation digests and dispatch reservations are never projected by a public RPC.
create policy authority_staff_can_read_own_roster on authority_enrolment_private.staff
  for select to authenticated using (user_id = (select auth.uid()) and authority_enrolment_private.staff_has_access(authority_id,true));
create policy authority_staff_can_read_own_org on authority_enrolment_private.organisations
  for select to authenticated using (authority_enrolment_private.staff_has_access(id,true));
create policy authority_case_read_scope on authority_enrolment_private.enrolments
  for select to authenticated using (
    authority_enrolment_private.staff_has_access(authority_id,true)
    or authority_enrolment_private.is_active_guardian(id)
  );

-- Open returns the only copy of the invitation. A request key prevents an
-- interrupted client from opening a second learner file on retry.
create function public.authority_open_enrolment(p_authority_id uuid,p_learner_label text,p_guardian_email text,p_request_id uuid default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_id uuid;
  v_email text := lower(btrim(p_guardian_email));
  v_label text := btrim(p_learner_label);
  v_token text;
  v_expires timestamptz := clock_timestamp() + interval '7 days';
begin
  perform authority_enrolment_private.require_admin(p_authority_id);
  if v_email is null or char_length(v_email) > 254 or v_email !~ '^[^@[:space:][:cntrl:]]+@[^@[:space:][:cntrl:]]+[.][^@[:space:][:cntrl:]]+$'
    or v_label is null or char_length(v_label) not between 1 and 120 or v_label ~ '[[:cntrl:]]' then
    raise exception using errcode = '22023', message = 'Enter a learner label and a valid guardian email.';
  end if;
  v_token := authority_enrolment_private.new_token();
  insert into authority_enrolment_private.enrolments(authority_id,learner_label,guardian_email,created_by,request_id,invite_digest,expires_at)
    values (p_authority_id,v_label,v_email,auth.uid(),coalesce(p_request_id,gen_random_uuid()),sha256(convert_to(v_token,'UTF8')),v_expires)
    on conflict (authority_id,created_by,request_id) do nothing returning id into v_id;
  if v_id is null then
    raise exception using errcode = '23505', message = 'This request already created an enrolment. Refresh the list and reissue its invitation if needed.';
  end if;
  insert into authority_enrolment_private.events(enrolment_id,actor_user_id,action) values (v_id,auth.uid(),'opened');
  return jsonb_build_object('enrolment_id',v_id,'invitation_token',v_token,'expires_at',v_expires);
end;
$$;

create function public.authority_reissue_invitation(p_enrolment_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_org uuid;
  v_token text;
  v_expires timestamptz := clock_timestamp() + interval '7 days';
begin
  select authority_id into v_org from authority_enrolment_private.enrolments where id = p_enrolment_id;
  perform authority_enrolment_private.require_admin(v_org);
  v_token := authority_enrolment_private.new_token();
  update authority_enrolment_private.enrolments set invite_digest=sha256(convert_to(v_token,'UTF8')), expires_at=v_expires
    where id=p_enrolment_id and claimed_at is null and closed_at is null;
  if not found then raise exception using errcode='22023',message='Only an open, unclaimed invitation can be reissued.'; end if;
  insert into authority_enrolment_private.events(enrolment_id,actor_user_id,action) values (p_enrolment_id,auth.uid(),'reissued');
  return jsonb_build_object('enrolment_id',p_enrolment_id,'invitation_token',v_token,'expires_at',v_expires);
end;
$$;

create function public.authority_close_enrolment(p_enrolment_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v_org uuid;
begin
  select authority_id into v_org from authority_enrolment_private.enrolments where id = p_enrolment_id;
  perform authority_enrolment_private.require_admin(v_org);
  update authority_enrolment_private.enrolments set closed_at=clock_timestamp(),closed_by=auth.uid(),invite_digest=null,expires_at=null
    where id=p_enrolment_id and closed_at is null;
  if found then
    insert into authority_enrolment_private.events(enrolment_id,actor_user_id,action) values (p_enrolment_id,auth.uid(),'closed');
  end if;
end;
$$;

create function public.authority_preview_invitation(p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('authority_name',o.name,'learner_label',e.learner_label,'expires_at',e.expires_at)
  from authority_enrolment_private.enrolments e
  join authority_enrolment_private.organisations o on o.id=e.authority_id
  join auth.users u on u.id=auth.uid() and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until <= now()) and lower(btrim(u.email))=e.guardian_email
  where p_token ~ '^[0-9a-f]{64}$' and e.invite_digest=sha256(convert_to(p_token,'UTF8'))
    and e.expires_at > statement_timestamp() and e.closed_at is null and e.claimed_at is null
    and o.verified_at <= now() and o.suspended_at is null;
$$;

create function public.authority_claim_invitation(p_token text)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  v_id uuid;
  v_hash bytea;
  v_user uuid := auth.uid();
begin
  if p_token ~ '^[0-9a-f]{64}$' then
    v_hash := sha256(convert_to(p_token,'UTF8'));
    select e.id into v_id from authority_enrolment_private.enrolments e
      join authority_enrolment_private.organisations o on o.id=e.authority_id
      join auth.users u on u.id=v_user and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until <= now()) and lower(btrim(u.email))=e.guardian_email
      where e.invite_digest=v_hash and e.claimed_at is null and e.closed_at is null
        and o.verified_at <= now() and o.suspended_at is null
      for share of o,u;
    update authority_enrolment_private.enrolments set guardian_user_id=v_user,claimed_at=clock_timestamp(),invite_digest=null,expires_at=null
      where id=v_id and invite_digest=v_hash and expires_at > clock_timestamp() and closed_at is null and claimed_at is null;
    if found then
      insert into authority_enrolment_private.events(enrolment_id,actor_user_id,action) values (v_id,v_user,'claimed');
      return v_id;
    end if;
  end if;
  raise exception using errcode='42501',message='This invitation is unavailable for this sign-in.';
end;
$$;

create function public.authority_my_workspaces()
returns jsonb language sql stable security definer set search_path = '' as $$
  with my_staff as materialized (
    select o.id,o.name from authority_enrolment_private.staff s
    join authority_enrolment_private.organisations o on o.id=s.authority_id
    join auth.users u on u.id=s.user_id and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until <= now())
    where s.user_id=auth.uid() and s.active and o.verified_at <= now() and o.suspended_at is null
  ), offices as (
    select * from my_staff where auth.jwt()->>'aal'='aal2'
  )
  select jsonb_build_object(
    'staff_mfa_required',coalesce((auth.jwt()->>'aal') <> 'aal2',true) and exists(select 1 from my_staff),
    'authorities',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name) order by name,id) from offices),'[]'::jsonb),
    'managed_enrolments',coalesce((
      select jsonb_agg(jsonb_build_object('id',e.id,'authority_id',o.id,'authority_name',o.name,'learner_label',e.learner_label,
          'guardian_email',e.guardian_email,'status',case when e.closed_at is not null then 'closed' when e.claimed_at is not null then 'active' else 'invited' end,
          'created_at',e.created_at,'expires_at',e.expires_at) order by e.created_at desc,e.id)
      from authority_enrolment_private.enrolments e join offices o on o.id=e.authority_id
    ),'[]'::jsonb),
    'guardian_enrolments',coalesce((
      select jsonb_agg(jsonb_build_object('id',e.id,'authority_id',o.id,'authority_name',o.name,
         'learner_label',e.learner_label,'status','active','created_at',e.created_at) order by e.created_at desc,e.id)
      from authority_enrolment_private.enrolments e join authority_enrolment_private.organisations o on o.id=e.authority_id
      join auth.users u on u.id=e.guardian_user_id and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until <= now())
      where e.guardian_user_id=auth.uid() and e.claimed_at is not null and e.closed_at is null
        and o.verified_at <= now() and o.suspended_at is null
    ),'[]'::jsonb));
$$;

-- The application server may gate creation of a new Auth identity on this check.
-- It confers no access to a learner: claim separately verifies the Auth identity.
create function public.authority_invite_matches(p_token text,p_email text)
returns boolean language sql stable security definer set search_path = '' as $$
  select authority_enrolment_private.matches(p_token,p_email);
$$;

create function public.authority_reserve_signin(p_email text,p_token text default null)
returns text language plpgsql volatile security definer set search_path = '' as $$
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
    where lower(u.email)=v_email and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until <= now()) and (
      exists (select 1 from authority_enrolment_private.staff s join authority_enrolment_private.organisations o on o.id=s.authority_id
        where s.user_id=u.id and s.active and o.verified_at <= now() and o.suspended_at is null)
      or exists (select 1 from authority_enrolment_private.enrolments e join authority_enrolment_private.organisations o on o.id=e.authority_id
        where e.guardian_user_id=u.id and e.claimed_at is not null and e.closed_at is null and o.verified_at <= now() and o.suspended_at is null)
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
$$;

revoke all on all functions in schema authority_enrolment_private from public, anon, authenticated, service_role;
-- OID-bound policy expressions may call these self-scoped predicates. Table and
-- schema access itself remains restricted to the reviewed RPC projections.
grant execute on function authority_enrolment_private.staff_has_access(uuid,boolean),
  authority_enrolment_private.is_active_guardian(uuid) to authenticated;

revoke all on function public.authority_my_workspaces(), public.authority_preview_invitation(text),
  public.authority_claim_invitation(text), public.authority_open_enrolment(uuid,text,text,uuid),
  public.authority_reissue_invitation(uuid), public.authority_close_enrolment(uuid),
  public.authority_invite_matches(text,text), public.authority_reserve_signin(text,text)
  from public, anon, authenticated, service_role;
grant execute on function public.authority_my_workspaces(), public.authority_preview_invitation(text),
  public.authority_claim_invitation(text), public.authority_open_enrolment(uuid,text,text,uuid),
  public.authority_reissue_invitation(uuid), public.authority_close_enrolment(uuid) to authenticated;
grant execute on function public.authority_invite_matches(text,text), public.authority_reserve_signin(text,text) to service_role;
commit;
