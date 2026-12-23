-- Authority-scoped preview configuration. No enrolment, evidence or notice writes.
-- Each mapping event starts a fresh scope, including reselecting an old jurisdiction.
create table authority_enrolment_private.config_events(
 authority_id uuid not null, seq integer not null check(seq>0),
 mapping integer not null, profile text not null, revision integer not null,
 actor uuid not null, operation text not null check(operation in ('grant','revoke','propose','approve','reject')),
 reason text not null check(length(btrim(reason)) between 8 and 500 and reason ~ '[^[:space:]]'),
 recorded_at timestamptz not null default clock_timestamp(),
 target uuid, setting text, expires timestamptz, proposal integer, details jsonb not null,
 primary key(authority_id,seq),
 foreign key(authority_id,mapping) references authority_enrolment_private.legislative_events(authority_id,seq),
 foreign key(profile,revision) references authority_enrolment_private.rule_packs,
 foreign key(authority_id,proposal) references authority_enrolment_private.config_events(authority_id,seq),
 unique(authority_id,proposal),
 check((operation in ('approve','reject'))=(proposal is not null)),
 check((operation in ('grant','revoke'))=(target is not null) and (target is null)=(setting is null)),
 check((operation='grant')=(expires is not null)),check(actor<>target)
);
create index config_scope on authority_enrolment_private.config_events(authority_id,mapping,revision,seq desc);
alter table authority_enrolment_private.config_events enable row level security;
revoke all on authority_enrolment_private.config_events from public,anon,authenticated,service_role;
create trigger preserve_configuration before update or delete or truncate on authority_enrolment_private.config_events
 for each statement execute function authority_enrolment_private.reject_evidence_change();

-- A recorded decision must refer to the exact proposal in this scope.
create function authority_enrolment_private.guard_config_decision() returns trigger
language plpgsql set search_path='' as $$
declare d authority_enrolment_private.config_events;
begin
 select * into d from authority_enrolment_private.config_events
  where authority_id=new.authority_id and seq=new.proposal and operation='propose'
    and mapping=new.mapping and profile=new.profile and revision=new.revision;
 if not found or new.seq<=d.seq then raise invalid_parameter_value;end if;
 if new.operation='approve' and (new.actor=d.actor or new.details is distinct from d.details)
 then raise insufficient_privilege;end if;
 return new;
end $$;
revoke all on function authority_enrolment_private.guard_config_decision() from public,anon,authenticated,service_role;
create trigger verify_config_decision before insert on authority_enrolment_private.config_events
 for each row when (new.proposal is not null) execute function authority_enrolment_private.guard_config_decision();

create function authority_enrolment_private.config_options(rules jsonb) returns jsonb
language sql immutable set search_path='' as $$
 select jsonb_build_object(
  'staff.peer','Peer check of draft findings',
  'staff.handover','Internal handover checklist')
  ||coalesce((select jsonb_object_agg(r->>'id',r->>'label') from jsonb_array_elements(rules) r
    where r->>'mode'='local' and r->>'owner' in ('authority','officer','registrar')),'{}')
$$;

-- Compare complete snapshots. Only server-defined local booleans can change.
create function authority_enrolment_private.config_diff(options jsonb,prior jsonb,candidate jsonb,allowed text[])
returns jsonb language plpgsql immutable set search_path='' as $$
declare delta jsonb;
begin
 if jsonb_typeof(candidate) is distinct from 'object'
  or exists(select from jsonb_each(candidate) where not options ? key or jsonb_typeof(value)<>'boolean')
  or exists(select from jsonb_object_keys(options) k where not candidate ? k)
 then raise invalid_parameter_value;end if;
 select coalesce(jsonb_object_agg(key,jsonb_build_object('before',prior->key,'after',value)),'{}') into delta
 from jsonb_each(candidate) where prior->key is distinct from value;
 if exists(select from jsonb_object_keys(delta) k where not (k=any(coalesce(allowed,'{}'::text[]))))
 then raise insufficient_privilege;end if;
 return delta;
end $$;

create function authority_enrolment_private.config_baseline(org uuid,region text,rev integer)
returns jsonb language sql stable set search_path='' as $$
 with mapping as (select seq,jurisdiction from authority_enrolment_private.legislative_events
   where authority_id=org and operation in ('map','clear') order by seq desc limit 1)
 select jsonb_build_object('mapping',m.seq,'profile',region,'revision',rev,'options',o.labels,
   'version',coalesce(e.seq,0),'settings',coalesce(e.details->'settings',
    (select jsonb_object_agg(k,false) from jsonb_object_keys(o.labels) k)))
 from mapping m join authority_enrolment_private.rule_packs p on p.profile=m.jurisdiction
 cross join lateral (select authority_enrolment_private.config_options(p.rules) labels) o
 left join lateral (select seq,details from authority_enrolment_private.config_events
  where authority_id=org and mapping=m.seq and profile=region and revision=rev and operation='approve'
  order by seq desc limit 1) e on true
 where p.profile=region and p.revision=rev and (now() at time zone p.zone)::date between p.valid_from and p.valid_until
$$;

-- Changes of employment invalidate old grants even after a later reactivation.
create function authority_enrolment_private.config_staff_version(org uuid,member uuid)
returns bigint language sql stable set search_path='' as $$
 select coalesce(max(seq),0) from authority_enrolment_private.admin_history
 where authority_id=org and subject=member and operation in ('staff_insert','staff_update','staff_delete')
$$;

create view authority_enrolment_private.config_grants as
 select g.* from (
  select distinct on(authority_id,mapping,revision,target,setting) *
  from authority_enrolment_private.config_events where operation in ('grant','revoke')
  order by authority_id,mapping,revision,target,setting,seq desc
 ) g join authority_enrolment_private.staff s on s.authority_id=g.authority_id and s.user_id=g.target and s.active and not s.is_registrar
 join auth.users u on u.id=g.target and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now())
 where g.operation='grant' and g.expires>clock_timestamp()
 and (g.details->>'staff_version')::bigint=authority_enrolment_private.config_staff_version(g.authority_id,g.target);
revoke all on authority_enrolment_private.config_grants from public,anon,authenticated,service_role;

create function public.authority_configuration(p_authority_id uuid,p_command text default 'read',p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 org uuid:=p_authority_id; me uuid:=auth.uid(); reg boolean; mapped integer; region text;
 pack authority_enrolment_private.rule_packs; base jsonb; token jsonb; n integer; leg integer;
 allowed text[]; reason_text text:=btrim(p_data->>'reason'); member uuid; option_key text;
 until_at timestamptz; days integer; payload jsonb:='{}'; ref integer; prior_version integer;
 candidate jsonb; delta jsonb; draft authority_enrolment_private.config_events; grant_ids jsonb;
 revisions jsonb; pending jsonb; staff_list jsonb; grants jsonb; audit jsonb;
begin
 if p_command is null or p_command not in ('read','grant','revoke','preview','propose','approve','reject')
  or jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text)>24000
  then raise invalid_parameter_value;end if;
 if p_command<>'read' then
  perform pg_advisory_xact_lock(hashtextextended('staff:'||org::text,0));
  perform pg_advisory_xact_lock(hashtextextended('legislation:'||org::text,0));
 end if;
 perform authority_enrolment_private.require_admin(org);
 select is_registrar into reg from authority_enrolment_private.staff where authority_id=org and user_id=me and active;
 if reg is null then raise insufficient_privilege;end if;
 select seq,jurisdiction into mapped,region from authority_enrolment_private.legislative_events
 where authority_id=org and operation in ('map','clear') order by seq desc limit 1;
 select * into pack from authority_enrolment_private.rule_packs
 where profile=region and (now() at time zone zone)::date between valid_from and valid_until;
 if not found then
  if p_command='read' then return jsonb_build_object('state','unmapped','registrar',reg);end if;
  raise exception using errcode='PT409';
 end if;
 base:=authority_enrolment_private.config_baseline(org,region,pack.revision);
 select coalesce(max(seq),0) into n from authority_enrolment_private.config_events where authority_id=org;
 select max(seq) into leg from authority_enrolment_private.legislative_events where authority_id=org;
 token:=jsonb_build_object('seq',n,'mapping',mapped,'legislation',leg,'revision',pack.revision);
 select coalesce(jsonb_object_agg(setting,seq),'{}') into grant_ids from authority_enrolment_private.config_grants
 where authority_id=org and mapping=mapped and revision=pack.revision and target=me;
 select array(select jsonb_object_keys(case when reg then base->'options' else grant_ids end)) into allowed;
 if not reg and cardinality(allowed)=0 then
  if p_command='read' then return jsonb_build_object('state','restricted');end if;
  raise insufficient_privilege;
 end if;
 if p_command='read' then
  if reg then
   select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'email',u.email) order by u.email),'[]') into staff_list
   from authority_enrolment_private.staff s join auth.users u on u.id=s.user_id
   where s.authority_id=org and s.active and not s.is_registrar and u.email_confirmed_at is not null
    and (u.banned_until is null or u.banned_until<=now());
   select coalesce(jsonb_agg(jsonb_build_object('target',target,'setting',setting,'expires',expires) order by seq desc),'[]')
    into grants from authority_enrolment_private.config_grants where authority_id=org and mapping=mapped and revision=pack.revision;
   select coalesce(jsonb_agg(to_jsonb(a) order by seq desc),'[]') into audit from
    (select seq,actor,reason,operation,recorded_at,profile,revision,mapping,target,setting,proposal,expires,details
     from authority_enrolment_private.config_events where authority_id=org order by seq desc limit 100) a;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('seq',seq,'settings',details->'settings','at',recorded_at) order by seq desc),'[]')
   into revisions from authority_enrolment_private.config_events
   where authority_id=org and mapping=mapped and revision=pack.revision and operation='approve';
  select coalesce(jsonb_agg(jsonb_build_object('seq',d.seq,'mine',d.actor=me,'reason',d.reason,'delta',d.details->'delta',
   'restore',d.details->'restore','stale',d.details->>'base'<>base->>'version' or (d.details->>'legislation')::integer<>leg
     or (d.details->>'staff_version')::bigint<>authority_enrolment_private.config_staff_version(org,d.actor)
     or (not (d.details->>'registrar')::boolean and exists(
      select from jsonb_object_keys(d.details->'delta') k where not exists(
       select from authority_enrolment_private.config_grants g where g.authority_id=org and g.mapping=mapped
        and g.revision=pack.revision and g.target=d.actor and g.setting=k and g.seq=(d.details->'grants'->>k)::int)))) order by d.seq desc),'[]')
  into pending from authority_enrolment_private.config_events d
  where d.authority_id=org and d.mapping=mapped and d.revision=pack.revision and d.operation='propose'
   and (reg or d.actor=me) and not exists(select from authority_enrolment_private.config_events x where x.authority_id=org and x.proposal=d.seq);
  return base||jsonb_build_object('state','ready','token',token,'registrar',reg,'allowed',allowed,'staff',staff_list,
   'grants',grants,'pending',pending,'revisions',revisions,'audit',audit,
   'protected',(select count(*) from jsonb_array_elements(pack.rules) r where r->>'mode'<>'local'));
 end if;
 if p_data->'token' is distinct from token then raise exception using errcode='PT409';end if;
 if p_command<>'preview' and (reason_text is null or jsonb_typeof(p_data->'reason')<>'string'
   or length(reason_text) not between 8 and 500 or reason_text!~'[^[:space:]]') then raise invalid_parameter_value;end if;
 if p_command in ('grant','revoke') then
  if not reg then raise insufficient_privilege;end if;
  member:=(p_data->>'target')::uuid;option_key:=p_data->>'setting';
  if member is null or member=me or option_key is null or not (base->'options' ? option_key)
   then raise insufficient_privilege;end if;
  if p_command='grant' then
   days:=(p_data->>'days')::integer;
   if days is null or days not between 1 and 90 then raise invalid_parameter_value;end if;
   perform 1 from authority_enrolment_private.staff s join auth.users u on u.id=s.user_id
    where s.authority_id=org and s.user_id=member and s.active and not s.is_registrar
    and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now()) for share of s,u;
   if not found then raise insufficient_privilege;end if;
   until_at:=clock_timestamp()+make_interval(days=>days);
   payload:=jsonb_build_object('staff_version',authority_enrolment_private.config_staff_version(org,member));
  end if;
 elsif p_command in ('preview','propose') then
  if p_data->>'restore' is not null then
   if not reg then raise insufficient_privilege;end if;
   prior_version:=(p_data->>'restore')::integer;
   if prior_version=0 then
    select jsonb_object_agg(k,false) into candidate from jsonb_object_keys(base->'options') k;
   else
    select details->'settings' into candidate from authority_enrolment_private.config_events
    where authority_id=org and mapping=mapped and revision=pack.revision and operation='approve' and seq=prior_version;
   end if;
  else candidate:=p_data->'settings';end if;
  delta:=authority_enrolment_private.config_diff(base->'options',base->'settings',candidate,allowed);
  if delta='{}' then raise invalid_parameter_value;end if;
  payload:=jsonb_build_object('settings',candidate,'delta',delta,'restore',prior_version,'base',base->'version',
    'legislation',leg,'staff_version',authority_enrolment_private.config_staff_version(org,me),
    'registrar',reg,'grants',grant_ids,'case_writes',0,'notices',0);
  if p_command='preview' then
   return jsonb_build_object('delta',delta,'restore',prior_version,'case_writes',0,'notices',0,
    'enabled_before',(select count(*) from jsonb_each(base->'settings') where value='true'::jsonb),
    'enabled_after',(select count(*) from jsonb_each(candidate) where value='true'::jsonb));
  end if;
  if p_data->'delta' is distinct from delta then raise exception using errcode='PT409';end if;
 else
  if not reg then raise insufficient_privilege;end if;
  ref:=(p_data->>'proposal')::integer;
  select * into draft from authority_enrolment_private.config_events where authority_id=org and seq=ref
   and mapping=mapped and revision=pack.revision and operation='propose';
  if not found or exists(select from authority_enrolment_private.config_events where authority_id=org and proposal=ref)
  then raise exception using errcode='PT409';end if;
  if p_command='approve' then
   if draft.actor=me then raise insufficient_privilege;end if;
   perform 1 from authority_enrolment_private.staff s join auth.users u on u.id=s.user_id
    where s.authority_id=org and s.user_id=draft.actor and s.active and s.is_registrar=(draft.details->>'registrar')::boolean
    and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now()) for share of s,u;
   if not found or draft.details->'base' is distinct from base->'version'
    or (draft.details->>'legislation')::integer<>leg
    or (draft.details->>'staff_version')::bigint<>authority_enrolment_private.config_staff_version(org,draft.actor)
   then raise exception using errcode='PT409';end if;
   if not (draft.details->>'registrar')::boolean then
    select array(select setting from authority_enrolment_private.config_grants
     where authority_id=org and mapping=mapped and revision=pack.revision and target=draft.actor
     and seq=(draft.details->'grants'->>setting)::integer) into allowed;
   end if;
   delta:=authority_enrolment_private.config_diff(base->'options',base->'settings',draft.details->'settings',allowed);
   if delta is distinct from draft.details->'delta' then raise exception using errcode='PT409';end if;
   payload:=draft.details;
  end if;
 end if;
 insert into authority_enrolment_private.config_events(authority_id,seq,mapping,profile,revision,actor,operation,reason,
  target,setting,expires,proposal,details)
 values(org,n+1,mapped,region,pack.revision,me,p_command,reason_text,member,option_key,until_at,ref,payload);
 return jsonb_build_object('seq',n+1);
end $$;
revoke all on function authority_enrolment_private.config_options(jsonb),
 authority_enrolment_private.config_diff(jsonb,jsonb,jsonb,text[]),
 authority_enrolment_private.config_baseline(uuid,text,integer),
 authority_enrolment_private.config_staff_version(uuid,uuid),
 public.authority_configuration(uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.authority_configuration(uuid,text,jsonb) to authenticated;

-- Approved defaults apply only to mapped simulations. Explicit what-if inputs
-- are retained separately from the baseline in saved results.
create or replace function public.authority_rule_preview(p_authority_id uuid,p_command text default 'catalogue',
 p_profile text default null,p_revision integer default null,p_day date default null,p_inputs jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare output jsonb; saved uuid; stamp timestamptz; sources jsonb; needs_check boolean; config jsonb; defaults jsonb;
begin
 perform authority_enrolment_private.require_admin(p_authority_id);
 if not exists(select from authority_enrolment_private.staff where active and is_registrar
   and authority_id=p_authority_id and user_id=auth.uid()) then raise insufficient_privilege;end if;
 if p_command='catalogue' then
  return jsonb_build_object('directory',authority_enrolment_private.legislative_directory(p_authority_id),
   'profiles',(select jsonb_agg(to_jsonb(p)||jsonb_build_object('today',(now() at time zone p.zone)::date,
    'configuration',authority_enrolment_private.config_baseline(p_authority_id,p.profile,p.revision),
    'sources',authority_enrolment_private.source_context(p_authority_id,p.profile,p.revision,(now() at time zone p.zone)::date))
   order by profile,revision desc) from authority_enrolment_private.rule_packs p
   where p.profile='EXAMPLE' or exists(select from authority_enrolment_private.framework_sources f
    where f.jurisdiction=p.profile and f.revision=p.revision)),
   'history',(select coalesce(jsonb_agg(to_jsonb(h) order by recorded_at desc),'[]') from (
     select id,recorded_at,inputs,result from authority_enrolment_private.rule_snapshots
     where authority_id=p_authority_id order by recorded_at desc,id limit 10) h));
 end if;
 if p_command is null or p_command not in ('preview','save') then raise invalid_parameter_value;end if;
 config:=authority_enrolment_private.config_baseline(p_authority_id,p_profile,p_revision);
 if config is not null then
  select coalesce(jsonb_object_agg(key,value),'{}') into defaults from jsonb_each(config->'settings')
   where key not like 'staff.%';
  if jsonb_typeof(p_inputs) is distinct from 'object' or (p_inputs ? 'local' and jsonb_typeof(p_inputs->'local')<>'object')
   then raise invalid_parameter_value;end if;
  p_inputs:=p_inputs||jsonb_build_object('local',defaults||coalesce(p_inputs->'local','{}'));
 end if;
 output:=authority_enrolment_private.evaluate_pack(p_profile,p_revision,p_day,p_inputs);
 sources:=authority_enrolment_private.source_context(p_authority_id,p_profile,p_revision,p_day);
 if p_profile<>'EXAMPLE' and not exists(select from jsonb_array_elements(sources) s where s->>'status'='reference')
 then raise exception using errcode='PT409',message='No reference sources.';end if;
 needs_check:=exists(select from jsonb_array_elements(sources) s where s->>'review_state'<>'checked' or s->>'operation'='flag');
 output:=output||jsonb_build_object('configuration',config,'sources',sources,'enforceable',false,'source_review',needs_check,
   'review',needs_check or (output->>'review')::boolean);
 if p_command='save' then
  insert into authority_enrolment_private.rule_snapshots(authority_id,actor,profile,revision,evaluated_on,inputs,result)
   values(p_authority_id,auth.uid(),p_profile,p_revision,p_day,p_inputs,output) returning id,recorded_at into saved,stamp;
 end if;
 return jsonb_build_object('result',output,'saved',saved,'recorded_at',stamp);
end $$;
