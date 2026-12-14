-- Requires 20261205200000. One evidence review per authority enrolment.
-- Pre-production candidate. No automatic registration or legal decisions.
begin;

create table authority_enrolment_private.review_events (
  enrolment_id uuid not null references authority_enrolment_private.enrolments(id),
  revision integer not null check (revision >= 1),
  actor uuid not null,
  actor_kind text not null check (actor_kind in ('officer','guardian')),
  action text not null check (action in ('request','submit','question','reply','record')),
  data jsonb not null check (jsonb_typeof(data)='object'),
  occurred_at timestamptz not null default clock_timestamp(),
  request_key uuid not null,
  primary key (enrolment_id,revision),
  unique (enrolment_id,actor,request_key)
);
alter table authority_enrolment_private.review_events enable row level security;
revoke all on authority_enrolment_private.review_events from public,anon,authenticated,service_role;

-- Depends on the authority enrolment migration and the evidence review migration.
-- Provision registrar appointments explicitly through a trusted administration process.
-- A registrar can manage this authority's enrolments, never read all review contents.

alter table authority_enrolment_private.staff
  add column is_registrar boolean not null default false;
alter table authority_enrolment_private.enrolments
  add column assigned_officer_id uuid,
  add column assignment_revision integer not null default 0,
  add constraint authority_assignment_revision_check check (
    (assigned_officer_id is null and assignment_revision=0)
    or (assigned_officer_id is not null and assignment_revision>0)
  );
-- Keep the creation identity and request-id uniqueness immutable. Until reassignment,
-- the creator is the assigned officer. Deleting a user must not undo a transfer.
create index authority_assigned_cases_idx on authority_enrolment_private.enrolments
  (authority_id, (coalesce(assigned_officer_id,created_by)),created_at desc,id);
create table authority_enrolment_private.assignment_events (
  enrolment_id uuid not null references authority_enrolment_private.enrolments(id),
  revision integer not null check (revision>0),
  registrar_id uuid not null,
  previous_officer_id uuid not null,
  new_officer_id uuid not null,
  occurred_at timestamptz not null default clock_timestamp(),
  primary key(enrolment_id,revision),
  check(new_officer_id<>registrar_id and new_officer_id<>previous_officer_id)
);
alter table authority_enrolment_private.assignment_events enable row level security;
revoke all on authority_enrolment_private.assignment_events from public,anon,authenticated,service_role;

-- The API verifies the token. A signed token surviving a logout or expired session
-- must not authorise a new read. The identity and assurance must match Auth.
create function authority_enrolment_private.session_live(p_mfa boolean)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(
    select 1 from auth.sessions s
    where s.user_id=auth.uid() and s.id::text=auth.jwt()->>'session_id'
      and (s.not_after is null or s.not_after>statement_timestamp())
      and (not p_mfa or (s.aal='aal2' and auth.jwt()->>'aal'='aal2'))
  );
$$;

-- No case may be managed or reviewed by its own guardian.
create function authority_enrolment_private.conflicted(p_guardian uuid,p_email text,p_actor uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select p_actor is null or p_actor is not distinct from p_guardian or exists (
    select 1 from auth.users u where u.id=p_actor and lower(btrim(u.email))=p_email
  );
$$;
create or replace function authority_enrolment_private.staff_has_access(p_authority_id uuid, p_require_mfa boolean)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from authority_enrolment_private.staff s
    join authority_enrolment_private.organisations o on o.id = s.authority_id
    join auth.users u on u.id = s.user_id and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until <= now())
    where s.authority_id = p_authority_id and s.user_id = auth.uid() and s.active
      and o.verified_at <= now() and o.suspended_at is null
      and authority_enrolment_private.session_live(p_require_mfa)
  );
$$;

create or replace function authority_enrolment_private.require_admin(p_authority_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  -- Hold the roster and organisation rows while writing. Deactivation and a
  -- concurrent office action therefore have a defined order.
  perform 1 from authority_enrolment_private.staff s
    join authority_enrolment_private.organisations o on o.id = s.authority_id
    join auth.users u on u.id = s.user_id and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until <= now())
    where s.authority_id = p_authority_id and s.user_id = auth.uid() and s.active
      and o.verified_at <= now() and o.suspended_at is null and authority_enrolment_private.session_live(true)
    for share of s,o,u;
  if not found then
    raise exception using errcode = '42501', message = 'Authority office access is unavailable.';
  end if;
end;
$$;

create or replace function authority_enrolment_private.is_active_guardian(p_enrolment_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from authority_enrolment_private.enrolments e
    join authority_enrolment_private.organisations o on o.id=e.authority_id
    join auth.users u on u.id=e.guardian_user_id and u.email_confirmed_at is not null
    where e.id=p_enrolment_id and e.guardian_user_id=auth.uid() and e.claimed_at is not null and e.closed_at is null
      and authority_enrolment_private.session_live(false)
      and auth.uid()<>coalesce(e.assigned_officer_id,e.created_by)
      and not exists (select 1 from authority_enrolment_private.staff s
                      where s.authority_id=e.authority_id and s.user_id=auth.uid() and s.active)
      and (u.banned_until is null or u.banned_until <= now()) and o.verified_at <= now() and o.suspended_at is null
  );
$$;

create or replace function public.authority_open_enrolment(p_authority_id uuid,p_learner_label text,p_guardian_email text,p_request_id uuid default null)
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
  if authority_enrolment_private.conflicted(null,v_email,auth.uid()) then
    raise exception using errcode='42501',message='This invitation is unavailable.';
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

create or replace function public.authority_preview_invitation(p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('authority_name',o.name,'learner_label',e.learner_label,'expires_at',e.expires_at)
  from authority_enrolment_private.enrolments e
  join authority_enrolment_private.organisations o on o.id=e.authority_id
  join auth.users u on u.id=auth.uid() and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until <= now()) and lower(btrim(u.email))=e.guardian_email
  where authority_enrolment_private.session_live(false)
    and auth.uid()<>coalesce(e.assigned_officer_id,e.created_by)
    and not exists (select 1 from authority_enrolment_private.staff s
                    where s.authority_id=e.authority_id and s.user_id=auth.uid() and s.active)
    and p_token ~ '^[0-9a-f]{64}$' and e.invite_digest=sha256(convert_to(p_token,'UTF8'))
    and e.expires_at > statement_timestamp() and e.closed_at is null and e.claimed_at is null
    and o.verified_at <= now() and o.suspended_at is null;
$$;

create or replace function public.authority_claim_invitation(p_token text)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  v_id uuid;
  v_hash bytea;
  v_user uuid := auth.uid();
begin
  if authority_enrolment_private.session_live(false) and p_token ~ '^[0-9a-f]{64}$' then
    v_hash := sha256(convert_to(p_token,'UTF8'));
    select e.id into v_id from authority_enrolment_private.enrolments e
      join authority_enrolment_private.organisations o on o.id=e.authority_id
      join auth.users u on u.id=v_user and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until <= now()) and lower(btrim(u.email))=e.guardian_email
      where e.invite_digest=v_hash and e.claimed_at is null and e.closed_at is null
        and o.verified_at <= now() and o.suspended_at is null
        and v_user<>coalesce(e.assigned_officer_id,e.created_by)
        and not exists (select 1 from authority_enrolment_private.staff s
                        where s.authority_id=e.authority_id and s.user_id=v_user and s.active)
      for update of e for share of o,u;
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

create or replace function public.authority_my_workspaces()
returns jsonb language sql stable security definer set search_path = '' as $$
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
      where (coalesce(e.assigned_officer_id,e.created_by)=auth.uid() or o.is_registrar)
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
$$;

create function authority_enrolment_private.case_metadata_access(p_enrolment_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from authority_enrolment_private.enrolments e
    join authority_enrolment_private.staff s on s.authority_id=e.authority_id and s.user_id=auth.uid()
    where e.id=p_enrolment_id and (coalesce(e.assigned_officer_id,e.created_by)=s.user_id or s.is_registrar)
      and authority_enrolment_private.staff_has_access(e.authority_id,true)
      and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,s.user_id)
  );
$$;
alter policy authority_case_read_scope on authority_enrolment_private.enrolments
  using (authority_enrolment_private.case_metadata_access(id)
         or authority_enrolment_private.is_active_guardian(id));

-- Serialise changes to the assignment, invitation or closure of a file. Recheck
-- access under the lock so a former officer cannot use an open browser tab.
create function authority_enrolment_private.lock_case(p_id uuid,p_registrar_only boolean)
returns authority_enrolment_private.enrolments language plpgsql volatile security definer set search_path='' as $$
declare
  v_org uuid;
  item authority_enrolment_private.enrolments%rowtype;
begin
  select authority_id into v_org from authority_enrolment_private.enrolments where id=p_id;
  perform authority_enrolment_private.require_admin(v_org);
  select e.* into item from authority_enrolment_private.enrolments e
    join authority_enrolment_private.staff s on s.authority_id=e.authority_id and s.user_id=auth.uid()
    where e.id=p_id and e.authority_id=v_org
      and (s.is_registrar or (not p_registrar_only and coalesce(e.assigned_officer_id,e.created_by)=s.user_id))
      and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,s.user_id)
    for update of e;
  if not found or not authority_enrolment_private.session_live(true) then
    raise exception using errcode='42501',message='Authority office access is unavailable.';
  end if;
  return item;
end;
$$;

-- No self-assignment by a registrar. The receiving officer must have an active
-- appointment in this authority, verified email and a verified second factor.
create function public.authority_reassign_enrolment(p_enrolment_id uuid,p_new_officer_id uuid,p_expected_revision integer)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare
  item authority_enrolment_private.enrolments%rowtype;
  prior uuid;
begin
  item:=authority_enrolment_private.lock_case(p_enrolment_id,true);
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

create or replace function public.authority_reissue_invitation(p_enrolment_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_token text;
  v_expires timestamptz := clock_timestamp() + interval '7 days';
begin
  perform authority_enrolment_private.lock_case(p_enrolment_id,false);
  v_token := authority_enrolment_private.new_token();
  update authority_enrolment_private.enrolments set invite_digest=sha256(convert_to(v_token,'UTF8')), expires_at=v_expires
    where id=p_enrolment_id and claimed_at is null and closed_at is null;
  if not found then raise exception using errcode='22023',message='Only an open, unclaimed invitation can be reissued.'; end if;
  insert into authority_enrolment_private.events(enrolment_id,actor_user_id,action) values (p_enrolment_id,auth.uid(),'reissued');
  return jsonb_build_object('enrolment_id',p_enrolment_id,'invitation_token',v_token,'expires_at',v_expires);
end;
$$;

create or replace function public.authority_close_enrolment(p_enrolment_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  perform authority_enrolment_private.lock_case(p_enrolment_id,false);
  update authority_enrolment_private.enrolments set closed_at=clock_timestamp(),closed_by=auth.uid(),invite_digest=null,expires_at=null
    where id=p_enrolment_id and closed_at is null;
  if found then
    insert into authority_enrolment_private.events(enrolment_id,actor_user_id,action) values (p_enrolment_id,auth.uid(),'closed');
  end if;
end;
$$;

create function authority_enrolment_private.live_reviewer(p_id uuid)
returns text language plpgsql volatile security definer set search_path='' as $$
declare
  e authority_enrolment_private.enrolments%rowtype;
  v uuid := auth.uid();
  result text;
begin
  -- All reads and writes recheck the signed-in identity, session and current role.
  select * into e from authority_enrolment_private.enrolments where id=p_id;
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
end; $$;

create function authority_enrolment_private.review_text(v jsonb,k text,max_length int)
returns boolean language sql immutable set search_path='' as $$
  select coalesce(jsonb_typeof(v->k)='string' and (v->>k) ~ '[^[:space:]]'
         and length(v->>k) <= max_length,false);
$$;

create function authority_enrolment_private.valid_event(a text,v jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
declare sample jsonb;
begin
  if jsonb_typeof(v) is distinct from 'object' or octet_length(v::text)>24576 then return false; end if;
  if a='request' then
    return v-array['focus','prompt','due']='{}'::jsonb
       and authority_enrolment_private.review_text(v,'focus',80)
       and authority_enrolment_private.review_text(v,'prompt',800)
       and (v->>'due') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
       and (v->>'due')::date is not null;
  elsif a='submit' then
    if v-array['statement','samples']<>'{}'::jsonb
       or not authority_enrolment_private.review_text(v,'statement',2000)
       or jsonb_typeof(v->'samples') is distinct from 'array' then return false; end if;
    if jsonb_array_length(v->'samples') not between 1 and 4 then return false; end if;
    for sample in select value from jsonb_array_elements(v->'samples') loop
      if jsonb_typeof(sample)<>'object' or sample-array['title','body','observed_on']<>'{}'::jsonb
         or not authority_enrolment_private.review_text(sample,'title',150)
         or not authority_enrolment_private.review_text(sample,'body',1800)
         or (sample->>'observed_on') is null
         or (sample->>'observed_on') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
         or (sample->>'observed_on')::date is null then return false; end if;
    end loop;
    return true;
  elsif a in ('question','reply') then
    return v-'text'='{}'::jsonb and authority_enrolment_private.review_text(v,'text',1200);
  elsif a='record' then
    return v-array['finding','reason']='{}'::jsonb and v->>'finding' in ('sufficient','visit')
       and authority_enrolment_private.review_text(v,'reason',1500);
  end if;
  return false;
exception when data_exception then return false;
end; $$;

create function authority_enrolment_private.review_state(a text)
returns text language sql immutable set search_path='' as $$
  select case a when 'request' then 'waiting' when 'submit' then 'ready' when 'question' then 'asked'
     when 'reply' then 'ready' when 'record' then 'done' else 'new' end
$$;

create function public.authority_review_write(p_enrolment_id uuid, p_version integer, p_key uuid,p_action text,p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare
  e authority_enrolment_private.enrolments%rowtype;
  old_event authority_enrolment_private.review_events%rowtype;
  who text;
  ver integer;
  current_state text;
begin
  who:=authority_enrolment_private.live_reviewer(p_enrolment_id);
  select * into e from authority_enrolment_private.enrolments where id=p_enrolment_id for update;
  if e.closed_at is not null or e.id is null then raise exception using errcode='42501',message='Review unavailable.';end if;
  if who='officer' then
    perform authority_enrolment_private.require_admin(e.authority_id);
  else
    perform 1 from authority_enrolment_private.organisations o join auth.users u on u.id=e.guardian_user_id
       where o.id=e.authority_id and o.suspended_at is null and o.verified_at<=now() and u.id=auth.uid()
       and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now()) for share of o,u;
    if not found then raise exception using errcode='42501',message='Review unavailable.';end if;
  end if;
  if who is distinct from authority_enrolment_private.live_reviewer(p_enrolment_id)
    or p_action is null or (who='guardian' and p_action not in ('submit','reply'))
    or (who='officer' and p_action not in ('request','question','record')) then
    raise exception using errcode='42501',message='Review unavailable.';
  end if;
  if p_version is null or p_key is null or authority_enrolment_private.valid_event(p_action,p_data) is not true then
    raise exception using errcode='22023',message='Check the required review fields.';
  end if;
  select * into old_event from authority_enrolment_private.review_events
    where enrolment_id=e.id and actor=auth.uid() and request_key=p_key;
  if found then
    if old_event.data is distinct from p_data or old_event.action<>p_action or p_version<>old_event.revision-1 then
      raise exception using errcode='23505',message='Request already used.';
    end if;
    return jsonb_build_object('version',old_event.revision,'state',authority_enrolment_private.review_state(old_event.action));
  end if;
  select revision,authority_enrolment_private.review_state(action) into ver,current_state
    from authority_enrolment_private.review_events where enrolment_id=e.id order by revision desc limit 1;
  ver:=coalesce(ver,0);
  current_state:=coalesce(current_state,'new');
  if ver<>p_version or not ((p_action='request' and current_state='new')
    or (p_action='submit' and current_state='waiting')
    or (p_action='question' and current_state='ready')
    or (p_action='reply' and current_state='asked')
    or (p_action='record' and current_state='ready')) then
    raise exception using errcode='PT409',message='Review changed. Reload and check the current step.';
  end if;
  insert into authority_enrolment_private.review_events(enrolment_id,revision,actor,actor_kind,action,data,request_key)
    values(e.id,ver+1,auth.uid(),who,p_action,p_data,p_key);
  return jsonb_build_object('version',ver+1,'state',authority_enrolment_private.review_state(p_action));
end; $$;

create function public.authority_review_read(p_enrolment_id uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare who text; result jsonb;
begin
  who:=authority_enrolment_private.live_reviewer(p_enrolment_id);
  select jsonb_build_object(
   'role',who, 'learner',e.learner_label,'authority',o.name,'version',coalesce(r.lastrev,0),
   'state',case when e.closed_at is not null then 'closed' else authority_enrolment_private.review_state(r.last_action) end,
   'events',coalesce(r.timeline,'[]'::jsonb),
   'enrolment_events',coalesce((select jsonb_agg(jsonb_build_object('action',t.action,'at',t.occurred_at,
     'role',case when t.action='claimed' then 'guardian' when t.action='reassigned' then 'registrar' else 'officer' end)
     order by t.occurred_at,t.id)
     from (select id,action,occurred_at from authority_enrolment_private.events where enrolment_id=e.id
           union all
           select revision,'reassigned',occurred_at from authority_enrolment_private.assignment_events
             where enrolment_id=e.id) t),'[]'::jsonb)
   ) into result
  from authority_enrolment_private.enrolments e
  join authority_enrolment_private.organisations o on o.id=e.authority_id
  left join lateral (select max(revision) lastrev,(array_agg(action order by revision desc))[1] last_action,
    jsonb_agg(jsonb_build_object('version',revision,'action',action,'role',actor_kind,'data',data,'at',occurred_at)
       order by revision) timeline
    from authority_enrolment_private.review_events where enrolment_id=e.id) r on true
  where e.id=p_enrolment_id and o.suspended_at is null
    and ((who='guardian' and authority_enrolment_private.is_active_guardian(e.id))
       or (who='officer' and coalesce(e.assigned_officer_id,e.created_by)=auth.uid() and authority_enrolment_private.staff_has_access(e.authority_id,true)));
  if result is null then raise exception using errcode='42501',message='Review unavailable.';end if;
  return result;
end; $$;
revoke all on function authority_enrolment_private.live_reviewer(uuid),
  authority_enrolment_private.review_text(jsonb,text,integer),authority_enrolment_private.valid_event(text,jsonb),
  authority_enrolment_private.review_state(text),public.authority_review_write(uuid,integer,uuid,text,jsonb),
  public.authority_review_read(uuid) from public,anon,authenticated,service_role;
grant execute on function public.authority_review_write(uuid,integer,uuid,text,jsonb),
  public.authority_review_read(uuid) to authenticated;



-- CREATE OR REPLACE preserves the existing grants. Restrict every new definer
-- explicitly, including environments with broad default privileges.
revoke all on function authority_enrolment_private.session_live(boolean),
  authority_enrolment_private.conflicted(uuid,text,uuid),
  authority_enrolment_private.case_metadata_access(uuid),
  authority_enrolment_private.lock_case(uuid,boolean),
  public.authority_reassign_enrolment(uuid,uuid,integer)
  from public, anon, authenticated, service_role;
grant execute on function authority_enrolment_private.case_metadata_access(uuid),
  public.authority_reassign_enrolment(uuid,uuid,integer) to authenticated;

-- One private, dated submission per review. Family membership and family records
-- remain unchanged. No attachment paths, other learners or private notes are copied.

create table authority_enrolment_private.submission_receipts (
  enrolment_id uuid primary key,
  revision integer not null,
  source text not null check(source in ('portfolio','direct')),
  input_hash bytea not null check(octet_length(input_hash)=32),
  image bytea check(octet_length(image) between 57 and 262144),
  foreign key (enrolment_id,revision)
    references authority_enrolment_private.review_events(enrolment_id,revision)
);
alter table authority_enrolment_private.submission_receipts enable row level security;
revoke all on authority_enrolment_private.submission_receipts from public,anon,authenticated,service_role;

-- Preview the guardian's own eligible material under the normal Homeschool
-- row policies. The guardian chooses the learner, never a name-based match.
create function public.authority_review_learners(p_enrolment_id uuid)
returns jsonb language plpgsql volatile security invoker set search_path='' as $$
begin
  if public.authority_review_read(p_enrolment_id)->>'role' is distinct from 'guardian' then
    raise exception using errcode='42501',message='Review unavailable.';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'label',
      concat_ws(' ',coalesce(nullif(btrim(l.preferred_name),''),l.first_name),l.surname))
      order by l.first_name,l.id),'[]'::jsonb)
    from public.learners l where exists(
      select 1 from public.family_members m
      where m.family_id=l.family_id and m.user_id=auth.uid() and m.role in ('owner','parent'))
  );
end; $$;

create function public.authority_review_samples(p_enrolment_id uuid,p_learner_id uuid)
returns jsonb language plpgsql volatile security invoker set search_path='' as $$
begin
  if public.authority_review_read(p_enrolment_id)->>'role' is distinct from 'guardian' then
    raise exception using errcode='42501',message='Review unavailable.';
  end if;
  return (
    select coalesce(jsonb_agg(to_jsonb(q) order by q.observed_on desc,q.id),'[]'::jsonb)
    from (
      select e.id,coalesce(nullif(btrim(e.title),''),'Learning sample') as title,
        e.what_happened as body,e.observed_on,e.updated_at
      from public.evidence_entries e
      join public.learners l on l.id=e.learner_id and l.family_id=e.family_id
      where l.id=p_learner_id and e.include_in_portfolio is true
        and e.updated_at is not null and e.observed_on is not null
        and char_length(btrim(e.title))<=150 is not false
        and char_length(e.what_happened)<=1800 and e.what_happened ~ '[^[:space:]]'
        and exists (select 1 from public.family_members m where m.family_id=e.family_id
          and m.user_id=auth.uid() and m.role in ('owner','parent'))
        and not exists (select 1 from public.evidence_entry_learner_links x where x.evidence_entry_id=e.id
          and (x.family_id is distinct from e.family_id or x.learner_id is distinct from l.id))
      order by e.observed_on desc,e.id limit 40
    ) q
  );
end; $$;

-- Structural PNG checks only. The browser first decodes and re-encodes a
-- new image. Never serve the bytes as HTML or issue a public object URL.
create function authority_enrolment_private.submission_png(encoded text)
returns bytea language plpgsql immutable strict set search_path='' as $$
declare
  img bytea;
  cursor_at integer:=33;
  bytes bigint;
  kind text;
  found_data boolean:=false;
begin
  if octet_length(encoded)>349528 then raise data_exception; end if;
  img:=decode(encoded,'base64');
  if octet_length(img) not between 57 and 262144 or replace(encode(img,'base64'),chr(10),'')<>encoded
    or substring(img from 1 for 16)<>decode('89504e470d0a1a0a0000000d49484452','hex')
    or get_byte(img,16)+get_byte(img,17)+get_byte(img,20)+get_byte(img,21)<>0
    or get_byte(img,18)*256+get_byte(img,19) not between 1 and 1600
    or get_byte(img,22)*256+get_byte(img,23) not between 1 and 1600
    or get_byte(img,24)<>8 or get_byte(img,25) not in (0,2,3,4,6)
    or get_byte(img,26)+get_byte(img,27)+get_byte(img,28)<>0
    or substring(img from octet_length(img)-11)<>decode('0000000049454e44ae426082','hex')
  then raise data_exception; end if;
  while cursor_at<octet_length(img)-12 loop
    if get_byte(img,cursor_at)<>0 then raise data_exception; end if;
    bytes:=get_byte(img,cursor_at+1)*65536+get_byte(img,cursor_at+2)*256+get_byte(img,cursor_at+3);
    kind:=encode(substring(img from cursor_at+5 for 4),'hex');
    if kind='49444154' then
      found_data:=found_data or bytes>0;
    elsif found_data or kind not in ('73524742','67414d41','70485973','6348524d','504c5445','74524e53')
      or bytes>768 then raise data_exception;
    end if;
    cursor_at:=cursor_at+bytes+12;
  end loop;
  if not found_data or cursor_at<>octet_length(img)-12 then raise data_exception; end if;
  return img;
exception when data_exception then
  raise exception using errcode='22023',message='Use a small PNG image.';
end; $$;

create function public.authority_review_submit(p_enrolment_id uuid,p_version integer,p_key uuid,
  p_statement text,p_learner_id uuid,p_sample_id uuid,p_updated_at timestamptz,p_direct jsonb,p_image text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare
  src text;
  img bytea;
  fingerprint bytea;
  work jsonb;
  prior record;
  out_event jsonb;
begin
  if authority_enrolment_private.live_reviewer(p_enrolment_id) is distinct from 'guardian' then
    raise exception using errcode='42501',message='Review unavailable.';
  end if;
  perform 1 from authority_enrolment_private.enrolments where id=p_enrolment_id for update;
  if authority_enrolment_private.live_reviewer(p_enrolment_id) is distinct from 'guardian' then
    raise exception using errcode='42501',message='Review unavailable.';
  end if;
  if p_key is null or p_version is null or p_statement is null or length(p_statement)>2000
    or (p_direct is null and (p_learner_id is null or p_sample_id is null or p_updated_at is null))
    or (p_direct is not null and (p_learner_id is not null or p_sample_id is not null or p_updated_at is not null
        or octet_length(p_direct::text)>24576)) then
    raise exception using errcode='22023',message='Choose one source and supply a statement.';
  end if;
  src:=case when p_direct is null then 'portfolio' else 'direct' end;
  img:=authority_enrolment_private.submission_png(p_image);
  fingerprint:=sha256(convert_to(jsonb_build_array(p_version,p_statement,p_learner_id,p_sample_id,
    extract(epoch from p_updated_at),p_direct,encode(sha256(img),'hex'))::text,'UTF8'));
  -- Retry only a byte-equivalent request. A raw text submission cannot be
  -- relabelled as a portfolio entry or receive a new image after the fact.
  select ev.revision,r.input_hash into prior
  from authority_enrolment_private.review_events ev
  left join authority_enrolment_private.submission_receipts r
    on r.enrolment_id=ev.enrolment_id and r.revision=ev.revision
  where ev.enrolment_id=p_enrolment_id and ev.actor=auth.uid() and ev.request_key=p_key;
  if found then
    if prior.input_hash is distinct from fingerprint then
      raise exception using errcode='23505',message='Request already used.';
    end if;
    return jsonb_build_object('version',prior.revision,'state','ready');
  end if;
  if src='portfolio' then
    -- Never trust posted sample text in portfolio mode. Recheck the owner,
    -- learner, single-learner scope and exact version at the point of copying.
    select jsonb_build_object('title',coalesce(nullif(btrim(e.title),''),'Learning sample'),
      'body',e.what_happened,'observed_on',e.observed_on) into work
    from public.evidence_entries e
    join public.learners l on l.id=e.learner_id and l.family_id=e.family_id
    join public.family_members m on m.family_id=l.family_id
    where m.user_id=auth.uid() and m.role in ('owner','parent')
      and l.id=p_learner_id and e.id=p_sample_id and e.updated_at=p_updated_at
      and e.include_in_portfolio is true
    for share of m,l for update of e;
    if not found or exists(
      select 1 from public.evidence_entry_learner_links x where x.evidence_entry_id=p_sample_id
        and (x.learner_id is distinct from p_learner_id or x.family_id is distinct from
              (select l.family_id from public.learners l where l.id=p_learner_id))
    ) then
      raise exception using errcode='PT409',message='The selected sample is unavailable. Refresh and choose again.';
    end if;
  else work:=p_direct;
  end if;
  out_event:=public.authority_review_write(p_enrolment_id,p_version,p_key,'submit',
    jsonb_build_object('statement',p_statement,'samples',jsonb_build_array(work)));
  insert into authority_enrolment_private.submission_receipts(enrolment_id,revision,source,input_hash,image)
    values(p_enrolment_id,(out_event->>'version')::integer,src,fingerprint,img);
  return out_event;
end; $$;

create function public.authority_review_receipt(p_enrolment_id uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  perform authority_enrolment_private.live_reviewer(p_enrolment_id);
  return (
    select jsonb_build_object('source',coalesce(r.source,'direct'),'has_image',r.image is not null,
      'image_sha256',encode(sha256(r.image),'hex'))
    from authority_enrolment_private.review_events e
    left join authority_enrolment_private.submission_receipts r on r.enrolment_id=e.enrolment_id and r.revision=e.revision
    where e.enrolment_id=p_enrolment_id and e.action='submit'
  );
end; $$;

create function public.authority_review_image(p_enrolment_id uuid)
returns text language plpgsql volatile security definer set search_path='' as $$
begin
  perform authority_enrolment_private.live_reviewer(p_enrolment_id);
  return (select replace(encode(r.image,'base64'),chr(10),'')
          from authority_enrolment_private.submission_receipts r where r.enrolment_id=p_enrolment_id);
end; $$;

revoke all on function authority_enrolment_private.submission_png(text),
  public.authority_review_learners(uuid),public.authority_review_samples(uuid,uuid),
  public.authority_review_submit(uuid,integer,uuid,text,uuid,uuid,timestamptz,jsonb,text),
  public.authority_review_receipt(uuid),public.authority_review_image(uuid)
  from public,anon,authenticated,service_role;
grant execute on function public.authority_review_learners(uuid),public.authority_review_samples(uuid,uuid),
  public.authority_review_submit(uuid,integer,uuid,text,uuid,uuid,timestamptz,jsonb,text),
  public.authority_review_receipt(uuid),public.authority_review_image(uuid) to authenticated;

-- A caller can see only summary rows for review files within the same current scope as the full read.
create function public.authority_review_queue()
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', e.id,'learner', e.learner_label, 'authority',o.name,
    'role', case when e.guardian_user_id=auth.uid() then 'guardian' else 'officer' end,
    'state', case when e.closed_at is not null then 'closed'
                  when e.claimed_at is null and recent.action is not null then 'invite'
                  else authority_enrolment_private.review_state(recent.action) end,
    'focus',first_request.data->>'focus','due',first_request.data->>'due')
    order by coalesce(recent.occurred_at,e.created_at) desc, e.id),'[]'::jsonb)
  from authority_enrolment_private.enrolments e
  join authority_enrolment_private.organisations o on o.id=e.authority_id
  left join authority_enrolment_private.review_events first_request on first_request.enrolment_id=e.id and first_request.revision=1
  left join lateral (select action,occurred_at from authority_enrolment_private.review_events
                      where enrolment_id=e.id order by revision desc limit 1) recent on true
  where auth.uid() is not null and o.verified_at<=now() and o.suspended_at is null
    and ((coalesce(e.assigned_officer_id,e.created_by)=auth.uid()
      and authority_enrolment_private.staff_has_access(e.authority_id,true)
      and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,auth.uid()))
      or (e.guardian_user_id=auth.uid() and authority_enrolment_private.is_active_guardian(e.id)
          and not exists(select 1 from authority_enrolment_private.staff s
              where s.authority_id=e.authority_id and s.user_id=auth.uid() and s.active)));
$$;
revoke all on function public.authority_review_queue() from public,anon,authenticated,service_role;
grant execute on function public.authority_review_queue() to authenticated;

create or replace function public.authority_reserve_signin(p_email text,p_token text default null)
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
revoke all on function public.authority_reserve_signin(text,text) from public, anon, authenticated;
grant execute on function public.authority_reserve_signin(text,text) to service_role;
notify pgrst,'reload schema';
commit;
