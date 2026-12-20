-- Individual preview decisions are isolated from registration and live enforcement.
-- The enrolment is the unit of access. Each application has an immutable timeline.
create table authority_enrolment_private.pathway_events(
 enrolment_id uuid not null references authority_enrolment_private.enrolments,
 seq integer not null check(seq>0), request_no integer not null check(request_no between 1 and seq),
 authority_id uuid not null, mapping integer not null, profile text not null, revision integer not null,
 assignment integer not null, actor uuid not null, capacity text not null check(capacity in ('guardian','officer','registrar')),
 action text not null check(action in ('request','withdraw','delegate','recall','approve','decline','appeal','uphold','overturn','renew','end')),
 reason text not null check(length(btrim(reason)) between 8 and 1600 and reason ~ '[^[:space:]]'),
 recorded_at timestamptz not null default clock_timestamp(),
 details jsonb not null default '{}',
 primary key(enrolment_id,seq),
 foreign key(enrolment_id,request_no) references authority_enrolment_private.pathway_events,
 foreign key(authority_id,mapping) references authority_enrolment_private.legislative_events,
 foreign key(profile,revision) references authority_enrolment_private.rule_packs,
 check((action='request')=(request_no=seq)),
 check(case when action in ('request','withdraw','appeal') then capacity='guardian'
  when action in ('approve','decline') then capacity in ('registrar','officer') else capacity='registrar' end)
);
create index pathway_cases on authority_enrolment_private.pathway_events(enrolment_id,mapping,revision,request_no,seq desc);
alter table authority_enrolment_private.pathway_events enable row level security;
revoke all on authority_enrolment_private.pathway_events from public,anon,authenticated,service_role;
create trigger preserve_pathways before update or delete or truncate on authority_enrolment_private.pathway_events
 for each statement execute function authority_enrolment_private.reject_evidence_change();
create trigger general_only before insert on authority_enrolment_private.pathway_events
 for each row execute function authority_enrolment_private.require_general_case();

create or replace function authority_enrolment_private.route_tasmania() returns trigger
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
  or exists(select from authority_enrolment_private.pathway_events where enrolment_id=new.enrolment_id)
 then raise exception using errcode='PT409',message='Existing general case requires reconciliation.';end if;
 insert into authority_enrolment_private.tas_routes(enrolment_id) values(new.enrolment_id) on conflict do nothing;
 return new;
end $$;

create function authority_enrolment_private.pathway_areas() returns text[]
language sql immutable set search_path='' as $$
 select array['English','Mathematics','Science','Humanities and Social Sciences','The Arts',
  'Languages','Health and Physical Education','Technologies']
$$;

-- Only a supported learning-area exemption can change coverage. Other
-- arrangements concern how a learner participates or provides evidence.
create function authority_enrolment_private.pathway_slot(region text,kind text,area text,method text)
returns text language plpgsql immutable set search_path='' as $$
begin
 if kind='area' and region='AU-VIC' and area=any(authority_enrolment_private.pathway_areas()) and method is null
 then return 'area:'||area;end if;
 if area is null and ((kind='alternative' and method in ('oral','annotated','demonstration'))
   or (kind='adjustment' and method in ('accessible','assisted','breaks'))
   or (kind='exceptional' and method in ('meeting','staged'))) then return kind;end if;
 raise invalid_parameter_value;
end $$;

create function authority_enrolment_private.pathway_period(data jsonb,day_at date)
returns jsonb language plpgsql immutable set search_path='' as $$
declare finish date; review_at date;
begin
 if coalesce(data->>'review','') !~ '^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$' or
  (data ? 'until' and coalesce(data->>'until','') !~ '^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$')
  or (not (data ? 'until') and data->'ongoing' is distinct from 'true'::jsonb)
  or (data ? 'until' and data ? 'ongoing') then raise invalid_parameter_value;end if;
 finish:=(data->>'until')::date;review_at:=(data->>'review')::date;
 if review_at<=day_at or review_at>finish then raise invalid_parameter_value;end if;
 return jsonb_build_object('from',day_at,'until',finish,'review',review_at);
end $$;

create function authority_enrolment_private.pathway_status(op text,period jsonb,day_at date)
returns text language sql immutable set search_path='' as $$
 select case when op in ('request','delegate','recall') then 'pending'
  when op='appeal' then 'appealed'
  when op in ('approve','overturn','renew') then
   case when (period->>'until')::date<day_at then 'expired'
    when (period->>'review')::date<=day_at then 'review_due' else 'active' end
  when op='end' then 'ended' when op='decline' then 'declined'
  when op='uphold' then 'upheld' else 'withdrawn' end
$$;

create function authority_enrolment_private.pathway_actions(state text,role_name text,delegated boolean,independent boolean)
returns text[] language sql immutable set search_path='' as $$
 select case
  when state='pending' and role_name='guardian' then array['withdraw']
  when state='pending' and role_name='registrar' then array['approve','decline',case when delegated then 'recall' else 'delegate' end]
  when state='pending' and role_name='officer' and delegated then array['approve','decline']
  when state in ('declined','ended') and role_name='guardian' then array['appeal']
  when state='appealed' and role_name='registrar' and independent then array['uphold','overturn']
  when state in ('active','review_due','expired') and role_name='registrar' then
   case when state='expired' then array['renew'] else array['renew','end'] end
  else array[]::text[] end
$$;

-- Serialised on the enrolment row. Count pending and appealed requests too,
-- so a later approval or restoration cannot exempt the final learning area.
create function authority_enrolment_private.check_pathway_slot(eid uuid,map_no integer,rev integer,day_at date,slot text,skip_no integer)
returns void language plpgsql stable set search_path='' as $$
declare duplicate boolean; areas integer;
begin
 with latest as (
  select distinct on(request_no) request_no,action,details from authority_enrolment_private.pathway_events
   where enrolment_id=eid and mapping=map_no and revision=rev and request_no is distinct from skip_no
   order by request_no,seq desc
 )
 select bool_or(r.details->>'slot'=slot),count(*) filter(where r.details->>'kind'='area')
 into duplicate,areas from latest l join authority_enrolment_private.pathway_events r
  on r.enrolment_id=eid and r.seq=l.request_no
 where authority_enrolment_private.pathway_status(l.action,l.details,day_at) in ('pending','active','review_due','appealed');
 if duplicate or (slot like 'area:%' and areas>=7) then
  raise exception using errcode='PT409',message='Overlapping arrangement or area limit.';end if;
end $$;

-- Feed only current decisions to the engine. Show the impact if a review
-- were selected, never select a learner for review from this function.
create function authority_enrolment_private.pathway_projection(eid uuid,map_no integer,region text,rev integer,day_at date)
returns jsonb language plpgsql stable set search_path='' as $$
declare active_rows jsonb; coverage jsonb:='[]'; area text; exempt boolean; evaluation jsonb;
begin
 with latest as (
  select distinct on(request_no) request_no,action,details from authority_enrolment_private.pathway_events
  where enrolment_id=eid and mapping=map_no and profile=region and revision=rev order by request_no,seq desc
 )
 select coalesce(jsonb_agg(jsonb_build_object('request',l.request_no,'kind',r.details->>'kind',
  'area',r.details->>'area','method',r.details->>'method','review',l.details->>'review','until',l.details->>'until')
  order by l.request_no),'[]') into active_rows
 from latest l join authority_enrolment_private.pathway_events r on r.enrolment_id=eid and r.seq=l.request_no
 where authority_enrolment_private.pathway_status(l.action,l.details,day_at) in ('active','review_due');
 if region='AU-VIC' and rev=1 then
  foreach area in array authority_enrolment_private.pathway_areas() loop
   exempt:=exists(select from jsonb_array_elements(active_rows) x where x->>'kind'='area' and x->>'area'=area);
   evaluation:=authority_enrolment_private.evaluate_pack(region,rev,day_at,
    jsonb_build_object('facts',jsonb_build_object('selected',true,'approved_exemption',exempt)));
   coverage:=coverage||jsonb_build_array(jsonb_build_object('area',area,'status',
    (select x->>'status' from jsonb_array_elements(evaluation->'items') x where x->>'id'='area')));
  end loop;
 end if;
 return jsonb_build_object('arrangements',active_rows,'coverage',coverage,'enforceable',false);
end $$;

create table authority_enrolment_private.pathway_documents(
 enrolment_id uuid not null, seq integer not null, kind text not null check(kind in ('png','pdf')),
 content bytea not null check(octet_length(content) between 1 and 655360),
 primary key(enrolment_id,seq),foreign key(enrolment_id,seq) references authority_enrolment_private.pathway_events
);
create table authority_enrolment_private.pathway_reads(
 enrolment_id uuid not null, seq integer not null, actor uuid not null,
 occurred timestamptz not null default clock_timestamp(),
 foreign key(enrolment_id,seq) references authority_enrolment_private.pathway_documents
);
do $install$
declare t text;
begin
 foreach t in array array['pathway_documents','pathway_reads'] loop
  execute format('alter table authority_enrolment_private.%I enable row level security',t);
  execute format('revoke all on authority_enrolment_private.%I from public,anon,authenticated,service_role',t);
  execute format('create trigger preserve_pathway before update or delete or truncate on authority_enrolment_private.%I
    for each statement execute function authority_enrolment_private.reject_evidence_change()',t);
 end loop;
end $install$;

create function authority_enrolment_private.pathway_queue(eid uuid,map_no integer,rev integer,day_at date,who text,viewer uuid)
returns jsonb language sql stable set search_path='' as $$
 with latest as (
  select distinct on(request_no) * from authority_enrolment_private.pathway_events
  where enrolment_id=eid and mapping=map_no and revision=rev order by request_no,seq desc
 ), current_rows as (
  select l.*,authority_enrolment_private.pathway_status(l.action,l.details,day_at) state,
   coalesce(l.action='delegate' and l.assignment=e.assignment_revision and
    (l.details->>'expires')::timestamptz>clock_timestamp()
    and (l.details->>'officer')::uuid=coalesce(e.assigned_officer_id,e.created_by)
    and (l.details->>'grant_version')::bigint=authority_enrolment_private.config_staff_version(e.authority_id,l.actor)
    and exists(select from authority_enrolment_private.staff g where g.authority_id=e.authority_id and g.user_id=l.actor and g.active and g.is_registrar)
    and (l.details->>'staff_version')::bigint=authority_enrolment_private.config_staff_version(e.authority_id,coalesce(e.assigned_officer_id,e.created_by))
    and exists(select from authority_enrolment_private.staff s where s.authority_id=e.authority_id
     and s.user_id=coalesce(e.assigned_officer_id,e.created_by) and s.active and not s.is_registrar),false) delegated,
   not exists(select from authority_enrolment_private.pathway_events x where x.enrolment_id=eid
    and x.request_no=l.request_no and x.actor=viewer and x.action in ('approve','decline','end','renew','delegate')) independent
  from latest l join authority_enrolment_private.enrolments e on e.id=l.enrolment_id
 )
 select coalesce(jsonb_agg(jsonb_build_object('id',c.request_no,'state',c.state,'delegated',c.delegated,
  'actions',authority_enrolment_private.pathway_actions(c.state,who,c.delegated,c.independent),
  'history',(select jsonb_agg(jsonb_build_object('seq',v.seq,'action',v.action,'reason',v.reason,
   'at',v.recorded_at,'role',v.capacity,'details',v.details-array['officer','staff_version','grant_version'],
   'kind',d.kind,'digest',encode(sha256(d.content),'hex'))||
   case when who='registrar' then jsonb_build_object('actor',v.actor,'delegate',v.details->>'officer') else '{}'::jsonb end
   order by v.seq) from authority_enrolment_private.pathway_events v
   left join authority_enrolment_private.pathway_documents d using(enrolment_id,seq)
   where v.enrolment_id=eid and v.request_no=c.request_no))
  order by c.seq desc),'[]') from current_rows c
$$;

create function public.authority_pathways(p_authority_id uuid,p_id uuid default null,p_command text default 'list',p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 m jsonb; links jsonb; who text; me uuid:=auth.uid(); org uuid; officer uuid;
 e authority_enrolment_private.enrolments; pack authority_enrolment_private.rule_packs;
 map_no integer; region text; day_at date; n integer; req integer; token jsonb; queue jsonb; output jsonb;
 reason_text text:=btrim(p_data->>'reason'); payload jsonb:='{}'; slot text;
 fmt text; bytes bytea; days integer; doc integer; lifecycle text; leg integer;
begin
 if p_command is null or p_command not in ('list','read','file','request','withdraw','delegate','recall','approve','decline','appeal','uphold','overturn','renew','end')
 or (p_command='list')<>(p_id is null) or jsonb_typeof(p_data) is distinct from 'object'
 or octet_length(p_data::text)>910000 then raise invalid_parameter_value;end if;
 m:=public.authority_my_workspaces();
 if (m->>'staff_mfa_required')::boolean is distinct from false then raise insufficient_privilege;end if;
 if p_authority_id is null then
  who:='guardian';links:=m->'guardian_enrolments';
 else
  perform authority_enrolment_private.require_admin(p_authority_id);
  select case when is_registrar then 'registrar' else 'officer' end into who
    from authority_enrolment_private.staff where authority_id=p_authority_id and user_id=me and active;
  links:=m->'managed_enrolments';
 end if;
 if p_command='list' then
  select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.learner_label,'authority',c.authority_name,
   'profile',p.profile,'waiting',coalesce(q.waiting,0),'due',coalesce(q.due,0)) order by c.learner_label,c.id),'[]') into output
  from jsonb_to_recordset(links) c(id uuid,authority_id uuid,learner_label text,authority_name text,status text)
  left join lateral (select seq,jurisdiction from authority_enrolment_private.legislative_events
   where authority_id=c.authority_id and operation in ('map','clear') order by seq desc limit 1) a on true
  left join authority_enrolment_private.rule_packs p on p.profile=a.jurisdiction and
   (now() at time zone p.zone)::date between p.valid_from and p.valid_until
  left join lateral (select count(*) filter(where state in ('pending','appealed')) waiting,
    count(*) filter(where state='review_due') due from (
     select distinct on(request_no) authority_enrolment_private.pathway_status(action,details,(now() at time zone p.zone)::date) state
     from authority_enrolment_private.pathway_events where enrolment_id=c.id and mapping=a.seq and revision=p.revision
     order by request_no,seq desc) h) q on true
  where c.status='active' and (who='guardian' or c.authority_id=p_authority_id);
  return jsonb_build_object('items',output);
 end if;
 select (x->>'authority_id')::uuid into org from jsonb_array_elements(links) x
 where x->>'id'=p_id::text and x->>'status'='active' and (who='guardian' or x->>'authority_id'=p_authority_id::text);
 if org is null then raise insufficient_privilege;end if;
 perform pg_advisory_xact_lock(hashtextextended('legislation:'||org::text,0));
 if who='guardian' then
  select * into e from authority_enrolment_private.enrolments where id=p_id for update;
  if authority_enrolment_private.live_reviewer(p_id) is distinct from 'guardian' then raise insufficient_privilege;end if;
 else
  e:=authority_enrolment_private.lock_case(p_id,who='registrar');
 end if;
 if e.authority_id is distinct from org or e.closed_at is not null or e.claimed_at is null
 or exists(select from authority_enrolment_private.tas_routes where enrolment_id=p_id) then raise insufficient_privilege;end if;
 select seq,jurisdiction into map_no,region from authority_enrolment_private.legislative_events
  where authority_id=org and operation in ('map','clear') order by seq desc limit 1;
 select * into pack from authority_enrolment_private.rule_packs where profile=region
  and (now() at time zone zone)::date between valid_from and valid_until;
 if not found then raise exception using errcode='PT409';end if;
 day_at:=(now() at time zone pack.zone)::date;
 select phase into lifecycle from authority_enrolment_private.registration_state(p_id,(now() at time zone 'UTC')::date);
 select max(seq) into leg from authority_enrolment_private.legislative_events where authority_id=org;
 select coalesce(max(seq),0) into n from authority_enrolment_private.pathway_events where enrolment_id=p_id;
 token:=jsonb_build_object('mapping',map_no,'revision',pack.revision,'assignment',e.assignment_revision,'seq',n,'day',day_at,'legislation',leg);
 if p_command='file' then
  doc:=(p_data->>'seq')::integer;
  select jsonb_build_object('kind',d.kind,'content',encode(d.content,'base64'),'digest',encode(sha256(d.content),'hex'))
   into output from authority_enrolment_private.pathway_documents d join authority_enrolment_private.pathway_events v using(enrolment_id,seq)
   where v.enrolment_id=p_id and v.mapping=map_no and v.revision=pack.revision and v.seq=doc;
  if output is null then raise insufficient_privilege;end if;
  insert into authority_enrolment_private.pathway_reads(enrolment_id,seq,actor) values(p_id,doc,me);
  return output;
 end if;
 queue:=authority_enrolment_private.pathway_queue(p_id,map_no,pack.revision,day_at,who,me);
 if p_command<>'read' then
  if p_data->'token' is distinct from token or lifecycle is distinct from 'open' or pack.revision<>1 then raise exception using errcode='PT409';end if;
  if jsonb_typeof(p_data->'reason') is distinct from 'string' or length(reason_text) not between 8 and 1600
   or reason_text!~'[^[:space:]]' then raise invalid_parameter_value;end if;
  if p_command='request' then
   if who<>'guardian' then raise insufficient_privilege;end if;
   req:=n+1;
   slot:=authority_enrolment_private.pathway_slot(region,p_data->>'kind',p_data->>'area',p_data->>'method');
   if pack.revision<>1 then raise insufficient_privilege;end if;
   payload:=jsonb_build_object('kind',p_data->>'kind','area',p_data->>'area','method',p_data->>'method','slot',slot,
    'duration',p_data->>'duration');
   if coalesce(p_data->>'duration','') not in ('temporary','ongoing') then raise invalid_parameter_value;end if;
  else
   req:=(p_data->>'request')::integer;
   if not exists(select from jsonb_array_elements(queue) x where (x->>'id')::int=req and (x->'actions') ? p_command)
    then raise insufficient_privilege;end if;
   select details->>'slot' into slot from authority_enrolment_private.pathway_events where enrolment_id=p_id and seq=req;
   if p_command in ('approve','overturn','renew') then
    payload:=authority_enrolment_private.pathway_period(p_data,day_at);
   elsif p_command='delegate' then
    days:=(p_data->>'days')::integer; officer:=coalesce(e.assigned_officer_id,e.created_by);
    if days is null or days not between 1 and 30 then raise invalid_parameter_value;end if;
    if officer=me or authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,officer)
     or not exists(select from authority_enrolment_private.staff s join auth.users u on u.id=s.user_id
      where s.authority_id=org and s.user_id=officer and s.active and not s.is_registrar
      and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now())
      and exists(select from auth.mfa_factors f where f.user_id=officer and f.status='verified'))
     then raise insufficient_privilege;end if;
    payload:=jsonb_build_object('officer',officer,'grant_version',authority_enrolment_private.config_staff_version(org,me),'staff_version',authority_enrolment_private.config_staff_version(org,officer),
     'expires',clock_timestamp()+make_interval(days=>days));
   end if;
  end if;
  if p_command in ('request','appeal','approve','renew','overturn') then
   perform authority_enrolment_private.check_pathway_slot(p_id,map_no,pack.revision,day_at,slot,req);
  end if;
  if p_data ? 'file' then
   if region='AU-VIC' or p_command not in ('request','appeal') then raise insufficient_privilege;end if;
   fmt:=p_data#>>'{file,kind}';
   if fmt='png' then bytes:=authority_enrolment_private.submission_png(p_data#>>'{file,content}');
   elsif fmt='pdf' then
    bytes:=decode(p_data#>>'{file,content}','base64');
    if octet_length(bytes)<64 or substring(bytes from 1 for 5)<>convert_to('%PDF-','UTF8')
     or position(convert_to('%%EOF','UTF8') in substring(bytes from greatest(1,octet_length(bytes)-64)))=0
    then raise invalid_parameter_value;end if;
   else raise invalid_parameter_value;end if;
   if bytes is null or octet_length(bytes)>655360 then raise invalid_parameter_value;end if;
  end if;
  insert into authority_enrolment_private.pathway_events(enrolment_id,seq,request_no,authority_id,mapping,profile,revision,
   assignment,actor,capacity,action,reason,details)
   values(p_id,n+1,req,org,map_no,region,pack.revision,e.assignment_revision,me,who,p_command,reason_text,payload);
  if bytes is not null then
   insert into authority_enrolment_private.pathway_documents values(p_id,n+1,fmt,bytes);
  end if;
  token:=jsonb_set(token,'{seq}',to_jsonb(n+1));
  queue:=authority_enrolment_private.pathway_queue(p_id,map_no,pack.revision,day_at,who,me);
 end if;
 return jsonb_build_object('id',p_id,'role',who,'profile',region,'today',day_at,'zone',pack.zone,'token',token,'phase',lifecycle,
   'areas',case when region='AU-VIC' then authority_enrolment_private.pathway_areas() end,'items',queue,
   'projection',authority_enrolment_private.pathway_projection(p_id,map_no,region,pack.revision,day_at));
end $$;
do $permissions$
declare f regprocedure;
begin
 for f in select p.oid::regprocedure from pg_proc p join pg_namespace ns on ns.oid=p.pronamespace
  where ns.nspname='authority_enrolment_private' and (p.proname like 'pathway\_%' or p.proname='check_pathway_slot')
 loop
  execute format('revoke all on function %s from public,anon,authenticated,service_role',f);
 end loop;
end $permissions$;
revoke all on function public.authority_pathways(uuid,uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.authority_pathways(uuid,uuid,text,jsonb) to authenticated;
