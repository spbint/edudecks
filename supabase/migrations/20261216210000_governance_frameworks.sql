-- Append-only authority settings. A null policy retires the previous version.
create table authority_enrolment_private.frameworks (
 authority_id uuid not null references authority_enrolment_private.organisations(id),
 revision integer not null check(revision>0),
 policy jsonb,
 published_by uuid not null,
 published_at timestamptz not null default now(),
 primary key(authority_id,revision)
);
create table authority_enrolment_private.registration_checks (
 enrolment_id uuid primary key references authority_enrolment_private.enrolments(id),
 authority_id uuid not null, revision integer not null, checked_by uuid not null,
 checked_at timestamptz not null default now(),
 foreign key(authority_id,revision) references authority_enrolment_private.frameworks
);
alter table authority_enrolment_private.frameworks enable row level security;
alter table authority_enrolment_private.registration_checks enable row level security;
revoke all on authority_enrolment_private.frameworks,authority_enrolment_private.registration_checks from public,anon,authenticated,service_role;

create function public.authority_framework(p_authority_id uuid,p_command text default 'read',p_expected integer default null,p_policy jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v integer; k text; lim integer; admin boolean;
begin
 perform authority_enrolment_private.require_admin(p_authority_id);
 select manages_staff into admin from authority_enrolment_private.staff
  where authority_id=p_authority_id and user_id=auth.uid() and active;
 if p_command is null or p_command not in ('read','publish','retire') then raise invalid_parameter_value;end if;
 if p_command<>'read' then
  if admin is not true then raise insufficient_privilege;end if;
  perform pg_advisory_xact_lock(hashtextextended('framework:'||p_authority_id::text,0));
  select coalesce(max(revision),0) into v from authority_enrolment_private.frameworks where authority_id=p_authority_id;
  if p_expected is distinct from v then raise exception using errcode='PT409';end if;
  if p_command='publish' then
   if jsonb_typeof(p_policy) is distinct from 'object' or octet_length(p_policy::text)>8192
    or p_policy-array['name','registration','cycle','days','focus','evidence','criteria','sufficient','visit']<>'{}'::jsonb
    or coalesce(p_policy->>'cycle','') not in ('term','year')
    or jsonb_typeof(p_policy->'days') is distinct from 'number'
    or (p_policy->>'days')!~'^[1-9][0-9]{0,2}$' or (p_policy->>'days')::integer>365
    or lower(btrim(p_policy->>'sufficient'))=lower(btrim(p_policy->>'visit')) then raise invalid_parameter_value;end if;
   for k,lim in select * from (values ('name',60),('registration',600),('focus',80),('evidence',220),('criteria',160),('sufficient',60),('visit',60)) fields(key,maximum) loop
    if jsonb_typeof(p_policy->k) is distinct from 'string' or length(btrim(p_policy->>k)) not between 1 and lim
     or (p_policy->>k)~'[[:cntrl:]]' then raise invalid_parameter_value;end if;
   end loop;
  else
   if not exists(select from authority_enrolment_private.frameworks where authority_id=p_authority_id and revision=v and policy is not null) then raise invalid_parameter_value;end if;
   p_policy:=null;
  end if;
  insert into authority_enrolment_private.frameworks(authority_id,revision,policy,published_by)
   values(p_authority_id,v+1,p_policy,auth.uid());
 end if;
 return coalesce((select jsonb_agg(to_jsonb(r) order by revision desc) from
   (select revision,policy,published_at from authority_enrolment_private.frameworks where authority_id=p_authority_id
    order by revision desc limit case when admin then 25 else 1 end) r),'[]'::jsonb);
end $$;

-- The legacy entry point remains usable without a published policy. When active,
-- reject stale clients and record the officer's confirmation in the same transaction.
create function authority_enrolment_private.check_framework() returns trigger
language plpgsql security definer set search_path='' as $$
declare f authority_enrolment_private.frameworks;
begin
 perform pg_advisory_xact_lock(hashtextextended('framework:'||new.authority_id::text,0));
 select * into f from authority_enrolment_private.frameworks where authority_id=new.authority_id order by revision desc limit 1;
 if f.policy is not null then
  if current_setting('governance.checked',true) is distinct from new.authority_id::text||':'||f.revision::text||':'||new.request_id::text
   or new.created_by is distinct from auth.uid() then raise exception using errcode='PT409';end if;
  insert into authority_enrolment_private.registration_checks(enrolment_id,authority_id,revision,checked_by)
   values(new.id,new.authority_id,f.revision,auth.uid());
 end if;
 return new;
end $$;
revoke all on function authority_enrolment_private.check_framework() from public,anon,authenticated,service_role;
create trigger framework_check after insert on authority_enrolment_private.enrolments
 for each row execute function authority_enrolment_private.check_framework();

create function public.authority_checked_enrolment(p_authority_id uuid,p_learner_label text,p_guardian_email text,p_request_id uuid,p_revision integer)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform authority_enrolment_private.require_admin(p_authority_id);
 perform pg_advisory_xact_lock(hashtextextended('framework:'||p_authority_id::text,0));
 if p_request_id is null or p_revision is null or not coalesce((select revision=p_revision and policy is not null
  from authority_enrolment_private.frameworks where authority_id=p_authority_id order by revision desc limit 1),false)
  then raise exception using errcode='PT409';end if;
 perform set_config('governance.checked',p_authority_id::text||':'||p_revision::text||':'||p_request_id::text,true);
 return public.authority_open_enrolment(p_authority_id,p_learner_label,p_guardian_email,p_request_id);
end $$;
revoke all on function public.authority_framework(uuid,text,integer,jsonb),public.authority_checked_enrolment(uuid,text,text,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.authority_framework(uuid,text,integer,jsonb),public.authority_checked_enrolment(uuid,text,text,uuid,integer) to authenticated;
