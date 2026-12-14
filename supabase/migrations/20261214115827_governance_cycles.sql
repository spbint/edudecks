begin;
-- Preserve every original receipt. Multiple completed cycles share a learner.
alter table authority_enrolment_private.submission_receipts drop constraint submission_receipts_pkey,
 add primary key(enrolment_id,revision);
create table authority_enrolment_private.files (
 enrolment_id uuid, revision int, ordinal int check(ordinal between 1 and 4),
 kind text not null check(kind in ('png','pdf')), content bytea not null,
 primary key(enrolment_id,revision,ordinal),
 foreign key(enrolment_id,revision) references authority_enrolment_private.submission_receipts
);
alter table authority_enrolment_private.files enable row level security;
revoke all on authority_enrolment_private.files from public,anon,authenticated,service_role;
create or replace function public.authority_review_write(p_enrolment_id uuid, p_version integer, p_key uuid,p_action text,p_data jsonb)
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
  if ver<>p_version or not ((p_action='request' and current_state in ('new','done'))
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
create or replace function public.authority_review_queue()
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
  left join lateral (select data from authority_enrolment_private.review_events where enrolment_id=e.id
    and action='request' order by revision desc limit 1) first_request on true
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
create or replace function public.authority_review_image(p_enrolment_id uuid)
returns text language plpgsql volatile security definer set search_path='' as $$
begin
  perform authority_enrolment_private.live_reviewer(p_enrolment_id);
  return (select replace(encode(r.image,'base64'),chr(10),'')
          from authority_enrolment_private.submission_receipts r where r.enrolment_id=p_enrolment_id order by revision desc limit 1);
end; $$;
create or replace function public.authority_review_receipt(p_enrolment_id uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
  perform authority_enrolment_private.live_reviewer(p_enrolment_id);
  return (
    select jsonb_build_object('source',coalesce(r.source,'direct'),'has_image',r.image is not null,
      'image_sha256',encode(sha256(r.image),'hex'))
    from authority_enrolment_private.review_events e
    left join authority_enrolment_private.submission_receipts r on r.enrolment_id=e.enrolment_id and r.revision=e.revision
    where e.enrolment_id=p_enrolment_id and e.action='submit' order by e.revision desc limit 1
  );
end; $$;
create or replace function public.authority_review_bundle(p_enrolment_id uuid,p_version integer,p_key uuid,
  p_statement text,p_learner_id uuid,p_sample_id uuid,p_updated_at timestamptz,p_direct jsonb,p_image text,p_extra jsonb,p_files jsonb)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare
  f jsonb;
  b bytea;
  n int := 0;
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
  if jsonb_typeof(p_extra) is distinct from 'array' or jsonb_array_length(p_extra)>3
     or jsonb_typeof(p_files) is distinct from 'array' or jsonb_array_length(p_files)>4
     or octet_length(p_files::text)>3000000 or p_image is not null then
    raise exception using errcode='22023', message='Invalid attachment bundle.';
  end if;
  src:=case when p_direct is null then 'portfolio' else 'direct' end;
  img:=authority_enrolment_private.submission_png(p_image);
  fingerprint:=sha256(convert_to(jsonb_build_array(p_version,p_statement,p_learner_id,p_sample_id,
    extract(epoch from p_updated_at),p_direct,p_extra,p_files)::text,'UTF8'));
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
    jsonb_build_object('statement',p_statement,'samples',jsonb_build_array(work)||p_extra));
  insert into authority_enrolment_private.submission_receipts(enrolment_id,revision,source,input_hash,image)
    values(p_enrolment_id,(out_event->>'version')::integer,src,fingerprint,img);
  for f in select value from jsonb_array_elements(p_files) loop
    n:=n+1;
    if f->>'kind'='png' then
      b:=authority_enrolment_private.submission_png(f->>'content');
    elsif f->>'kind'='pdf' then
      b:=decode(f->>'content','base64');
      if octet_length(b) not between 64 and 1048576 or substring(b from 1 for 5)<>convert_to('%PDF-','UTF8')
         or position(convert_to('%%EOF','UTF8') in substring(b from greatest(1,octet_length(b)-64)))=0 then
        raise exception using errcode='22023', message='Invalid PDF.';
      end if;
    else raise exception using errcode='22023',message='Invalid file type.';
    end if;
    insert into authority_enrolment_private.files values(p_enrolment_id,(out_event->>'version')::int,n,f->>'kind',b);
  end loop;
  return out_event;
end; $$;

create function public.authority_review_files(p_enrolment_id uuid,p_revision int)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
 perform authority_enrolment_private.live_reviewer(p_enrolment_id);
 return (select jsonb_build_object('source',r.source,'files',(
   select coalesce(jsonb_agg(jsonb_build_object('kind',kind,'content',replace(encode(content,'base64'),chr(10),''),
     'digest',encode(sha256(content),'hex')) order by ordinal),'[]'::jsonb)
   from (select ordinal,kind,content from authority_enrolment_private.files where enrolment_id=r.enrolment_id and revision=r.revision
      union all select 0,'png',r.image where r.image is not null) f))
   from authority_enrolment_private.submission_receipts r where enrolment_id=p_enrolment_id and revision=p_revision);
end; $$;

create table authority_enrolment_private.plans(
 id uuid primary key default gen_random_uuid(), enrolment_id uuid not null references authority_enrolment_private.enrolments,
 officer uuid not null, opens date not null, due date not null, focus text not null, prompt text not null,
 created_at timestamptz default now(), cancelled_at timestamptz, issued int, check(due>opens));
create unique index one_plan_per_day on authority_enrolment_private.plans(enrolment_id,opens) where cancelled_at is null;
create table authority_enrolment_private.requirements(
 id uuid primary key default gen_random_uuid(),authority_id uuid not null references authority_enrolment_private.organisations,
 jurisdiction text not null,focus text not null,prompt text not null,created_by uuid not null,created_at timestamptz default now());
create table authority_enrolment_private.alerts(
 id uuid primary key default gen_random_uuid(), enrolment_id uuid not null, revision int not null,
 kind text not null, attempts int not null default 0, next_try timestamptz default now(), accepted timestamptz,
 unique(enrolment_id,revision,kind), foreign key(enrolment_id,revision) references authority_enrolment_private.review_events);
alter table authority_enrolment_private.plans enable row level security;
alter table authority_enrolment_private.requirements enable row level security;
alter table authority_enrolment_private.alerts enable row level security;
revoke all on authority_enrolment_private.plans,authority_enrolment_private.requirements,authority_enrolment_private.alerts from public,anon,authenticated,service_role;
create function authority_enrolment_private.queue_alert() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into authority_enrolment_private.alerts(enrolment_id,revision,kind) values(new.enrolment_id,new.revision,new.action);
 return new;
end; $$;
revoke all on function authority_enrolment_private.queue_alert from public,anon,authenticated,service_role;
create trigger governance_alert after insert on authority_enrolment_private.review_events for each row execute function authority_enrolment_private.queue_alert();

create function public.authority_review_planning(p_enrolment_id uuid,p_command text default 'read',p_data jsonb default '{}')
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare e authority_enrolment_private.enrolments; d date; due_date date; focus_text text; prompt_text text; jurisdiction text;
begin
 e:=authority_enrolment_private.lock_case(p_enrolment_id,false);
 if e.closed_at is not null or authority_enrolment_private.live_reviewer(e.id)<>'officer' then raise insufficient_privilege; end if;
 if p_command in ('schedule','template') then
   focus_text:=btrim(p_data->>'focus'); prompt_text:=btrim(p_data->>'prompt');
   if coalesce(length(focus_text),0) not between 1 and 80 or coalesce(length(prompt_text),0) not between 1 and 800 then raise invalid_parameter_value; end if;
   if p_command='template' then
     jurisdiction:=btrim(p_data->>'jurisdiction');
     if coalesce(length(jurisdiction),0) not between 1 and 100 then raise invalid_parameter_value; end if;
     insert into authority_enrolment_private.requirements(authority_id,jurisdiction,focus,prompt,created_by) values(e.authority_id,jurisdiction,focus_text,prompt_text,auth.uid());
   else
     if jsonb_typeof(p_data->'dates') is distinct from 'array' or jsonb_array_length(p_data->'dates') not between 1 and 12 then raise invalid_parameter_value; end if;
     for d in select value::date from jsonb_array_elements_text(p_data->'dates') loop
       due_date:=d+(p_data->>'days')::int;
       if d<=current_date or d>current_date+3660 or due_date-d not between 1 and 365 then raise invalid_parameter_value; end if;
       insert into authority_enrolment_private.plans(enrolment_id,officer,opens,due,focus,prompt) values(e.id,auth.uid(),d,due_date,focus_text,prompt_text);
     end loop;
   end if;
 elsif p_command='cancel' then
   update authority_enrolment_private.plans set cancelled_at=now() where id=(p_data->>'id')::uuid and enrolment_id=e.id and issued is null and cancelled_at is null;
   if not found then raise exception using errcode='PT409'; end if;
 elsif p_command<>'read' then raise invalid_parameter_value;
 end if;
 return jsonb_build_object('templates',coalesce((select jsonb_agg(jsonb_build_object('id',id,'jurisdiction',r.jurisdiction,'focus',focus,'prompt',prompt) order by created_at desc)
   from authority_enrolment_private.requirements r where authority_id=e.authority_id),'[]'::jsonb),
   'plans',coalesce((select jsonb_agg(jsonb_build_object('id',id,'opens',opens,'due',due,'focus',focus,'prompt',prompt,'assigned',officer=auth.uid()) order by opens)
   from authority_enrolment_private.plans where enrolment_id=e.id and cancelled_at is null and issued is null),'[]'::jsonb),
   'mail',coalesce((select jsonb_agg(jsonb_build_object('kind',kind,'revision',revision,'status',case when accepted is not null then 'Provider accepted' when attempts>=5 then 'Check delivery' else 'Pending' end) order by revision desc)
   from authority_enrolment_private.alerts where enrolment_id=e.id),'[]'::jsonb));
end; $$;

create function public.authority_review_roster(p_authority_id uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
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
   where e.authority_id=p_authority_id and e.closed_at is null and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,auth.uid())),'[]'::jsonb));
end; $$;


-- Daily run uses UTC. Explicitly scheduled cycles never supersede a pending submission.
create function public.authority_review_dispatch(p_key uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare x record; prev authority_enrolment_private.review_events; payload jsonb;
begin
 if p_key is null then
   for x in select p.* from authority_enrolment_private.plans p join authority_enrolment_private.enrolments e on e.id=p.enrolment_id
     join authority_enrolment_private.organisations o on o.id=e.authority_id and o.verified_at<=now() and o.suspended_at is null
     join authority_enrolment_private.staff s on s.user_id=p.officer and s.authority_id=e.authority_id and s.active
     join auth.users u on u.id=s.user_id and u.email_confirmed_at is not null and coalesce(u.banned_until,now())<=now()
     where p.opens<=current_date and p.due>current_date and p.cancelled_at is null and p.issued is null
       and e.closed_at is null and e.claimed_at is not null and p.officer=coalesce(e.assigned_officer_id,e.created_by)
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
    where r.action='request' and k.needed and not exists(select 1 from authority_enrolment_private.review_events later where later.enrolment_id=r.enrolment_id and later.revision>r.revision)
   on conflict do nothing;
 end if;
 with batch as (
   select a.id,u.email from authority_enrolment_private.alerts a join authority_enrolment_private.review_events ev using(enrolment_id,revision)
   join authority_enrolment_private.enrolments e on e.id=a.enrolment_id and e.closed_at is null and e.claimed_at is not null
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
end; $$;
create function public.authority_review_ack(p_id uuid)
returns void language sql volatile security definer set search_path='' as $$
 update authority_enrolment_private.alerts set accepted=now() where id=p_id and accepted is null and attempts>0
$$;

revoke all on function public.authority_review_bundle from public,anon,authenticated,service_role;
grant execute on function public.authority_review_bundle to authenticated;
revoke all on function public.authority_review_files from public,anon,authenticated,service_role;
grant execute on function public.authority_review_files to authenticated;
revoke all on function public.authority_review_planning from public,anon,authenticated,service_role;
grant execute on function public.authority_review_planning to authenticated;
revoke all on function public.authority_review_roster from public,anon,authenticated,service_role;
grant execute on function public.authority_review_roster to authenticated;
revoke all on function public.authority_review_dispatch from public,anon,authenticated,service_role;
grant execute on function public.authority_review_dispatch to service_role;
revoke all on function public.authority_review_ack from public,anon,authenticated,service_role;
grant execute on function public.authority_review_ack to service_role;
notify pgrst, 'reload schema';
commit;
