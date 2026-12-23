-- Authority-local guidance editions. Rule modes, deadlines and statutory outcomes stay locked.
create table authority_enrolment_private.change_events(
 authority_id uuid not null references authority_enrolment_private.organisations,
 seq int not null, proposal int not null, mapping int not null, profile text not null, revision int not null,
 rule_id text not null, action text not null check(action in ('propose','approve','reject','withdraw')),
 actor uuid not null, recorded_at timestamptz not null default clock_timestamp(),
 source_record jsonb not null, citation text not null, wording text not null, reason text not null,
 starts date not null, existing_from date not null check(existing_from>=starts),
 impact int not null, primary key(authority_id,seq),
 check((action='propose')=(seq=proposal))
);
create index change_history on authority_enrolment_private.change_events(authority_id,mapping,proposal,seq desc);
create table authority_enrolment_private.decision_editions(
 enrolment_id uuid not null, stream text not null, event_no bigint not null,
 captured timestamptz not null default clock_timestamp(), edition jsonb not null,
 primary key(enrolment_id,stream,event_no)
);
alter table authority_enrolment_private.change_events enable row level security;
alter table authority_enrolment_private.decision_editions enable row level security;
revoke all on authority_enrolment_private.change_events,authority_enrolment_private.decision_editions from public,anon,authenticated,service_role;
create trigger preserve_changes before update or delete or truncate on authority_enrolment_private.change_events
 for each statement execute function authority_enrolment_private.reject_evidence_change();
create trigger preserve_editions before update or delete or truncate on authority_enrolment_private.decision_editions
 for each statement execute function authority_enrolment_private.reject_evidence_change();

create function authority_enrolment_private.guidance_editions(org uuid,map_no int,region text,rev int,day_at date,joined date)
returns jsonb language sql stable set search_path='' as $$
 with latest as (
  select distinct on(proposal) * from authority_enrolment_private.change_events
  where authority_id=org and mapping=map_no and profile=region and revision=rev order by proposal,seq desc
 ), dated as (
  select *,case when joined<starts then existing_from else starts end as applies from latest where action='approve'
 ), active as (
  select distinct on(rule_id) * from dated where applies<=day_at order by rule_id,seq desc
 )
 select coalesce(jsonb_object_agg(rule_id,jsonb_build_object('version',proposal,'wording',wording,
 'citation',citation,'from',applies,'source',source_record->>'source_id','sourceVersion',source_record->'version')),'{}') from active
$$;
revoke all on function authority_enrolment_private.guidance_editions(uuid,int,text,int,date,date) from public,anon,authenticated,service_role;

create function authority_enrolment_private.capture_edition() returns trigger language plpgsql set search_path='' as $$
declare ctx record; local_day date; snapshot jsonb;
begin
 select e.authority_id,e.claimed_at,m.seq,p.* into ctx from authority_enrolment_private.general_enrolments e
 cross join lateral (select seq,jurisdiction from authority_enrolment_private.legislative_events
  where authority_id=e.authority_id and operation in ('map','clear') order by seq desc limit 1) m
 join authority_enrolment_private.rule_packs p on p.profile=m.jurisdiction and p.revision=1
 where e.id=new.enrolment_id and (now() at time zone p.zone)::date between p.valid_from and p.valid_until;
 if not found then return new;end if;
 local_day:=(now() at time zone ctx.zone)::date;
 snapshot:=jsonb_build_object('profile',ctx.profile,'revision',ctx.revision,'mapping',ctx.seq,'day',local_day,
 'rules',ctx.rules,'configuration',authority_enrolment_private.config_baseline(ctx.authority_id,ctx.profile,ctx.revision),
 'pathways',authority_enrolment_private.pathway_projection(new.enrolment_id,ctx.seq,ctx.profile,ctx.revision,local_day),
 'sources',authority_enrolment_private.source_context(ctx.authority_id,ctx.profile,ctx.revision,local_day),
 'guidance',authority_enrolment_private.guidance_editions(ctx.authority_id,ctx.seq,ctx.profile,ctx.revision,local_day,
 (ctx.claimed_at at time zone ctx.zone)::date));
 insert into authority_enrolment_private.decision_editions(enrolment_id,stream,event_no,edition)
 values(new.enrolment_id,tg_table_name,(to_jsonb(new)->>tg_argv[0])::bigint,snapshot);
 return new;
end $$;
revoke all on function authority_enrolment_private.capture_edition() from public,anon,authenticated,service_role;
create trigger record_registration_edition after insert on authority_enrolment_private.registration_events
 for each row execute function authority_enrolment_private.capture_edition('seq');
create trigger record_review_edition after insert on authority_enrolment_private.review_events
 for each row execute function authority_enrolment_private.capture_edition('revision');

create function public.authority_changes(p_authority_id uuid,p_command text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 org uuid:=p_authority_id; directory jsonb; pack authority_enrolment_private.rule_packs; map_no int;
 day_at date; sources jsonb; rules jsonb; learners jsonb; src jsonb; n int; rid text; msg text;
 proposed authority_enrolment_private.change_events; first_day date; later_day date; words text; cite text;
begin
 perform authority_enrolment_private.require_admin(org);
 if not exists(select from authority_enrolment_private.staff where active and is_registrar
 and authority_id=org and user_id=auth.uid()) then raise insufficient_privilege;end if;
 if p_command is null or p_command not in ('list','propose','reject','approve','withdraw')
 or jsonb_typeof(p_data) is distinct from 'object' then raise invalid_parameter_value;end if;
 perform pg_advisory_xact_lock(hashtextextended('legislation:'||org::text,0));
 directory:=authority_enrolment_private.legislative_directory(org);
 select max(seq) into map_no from authority_enrolment_private.legislative_events where authority_id=org and operation in ('map','clear');
 select * into pack from authority_enrolment_private.rule_packs where profile=directory->>'mapped'
 and revision=1 and profile<>'EXAMPLE' and (now() at time zone zone)::date between valid_from and valid_until;
 if not found then
  if p_command='list' then return '{"mapped":false}'::jsonb;end if;
  raise insufficient_privilege;
 end if;
 day_at:=(now() at time zone pack.zone)::date;
 sources:=authority_enrolment_private.source_context(org,pack.profile,pack.revision,day_at);
 select coalesce(jsonb_agg(r),'[]') into rules from jsonb_array_elements(pack.rules) r
 where r->>'owner'='family' and r->>'mode' not in ('prohibited','safeguard')
 and not (pack.profile='AU-VIC' and r->>'id'='area');
 select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'name',e.learner_label,
 'joined',(e.claimed_at at time zone pack.zone)::date) order by e.id),'[]') into learners
 from jsonb_to_recordset(public.authority_my_workspaces()->'managed_enrolments') m(id uuid,authority_id uuid,status text)
 join authority_enrolment_private.general_enrolments e on e.id=m.id and e.authority_id=m.authority_id
 where m.authority_id=org and m.status='active' and e.closed_at is null and e.claimed_at is not null;
 select coalesce(max(seq),0) into n from authority_enrolment_private.change_events where authority_id=org;
 if p_command<>'list' then
  if p_data->>'expected' is distinct from n::text or p_data->>'register' is distinct from directory->>'seq'
  or p_data->>'cohort' is distinct from md5(learners::text) then
   raise exception using errcode='PT409',message='Reload impact and sources';end if;
  msg:=trim(p_data->>'reason');
  if coalesce(length(msg),0) not between 8 and 800 then raise invalid_parameter_value;end if;
  if p_command='propose' then
   rid:=p_data->>'rule';words:=trim(p_data->>'wording');cite:=trim(p_data->>'citation');
   first_day:=(p_data->>'starts')::date;later_day:=coalesce(nullif(p_data->>'existing','')::date,first_day);
   select x into src from jsonb_array_elements(sources) x where x->>'source_id'=p_data->>'source'
    and x->>'status'='reference' and x->>'version'=p_data->>'version';
   if src is null or not exists(select from jsonb_array_elements(rules) r where r->>'id'=rid)
    or coalesce(length(words),0) not between 10 and 600 or coalesce(length(cite),0) not between 5 and 200
    or first_day is null or first_day<day_at or later_day<first_day or later_day>pack.valid_until
    or exists(select from (select distinct on(proposal) * from authority_enrolment_private.change_events
     where authority_id=org and mapping=map_no and rule_id=rid order by proposal,seq desc) h
     where action='propose' or (action='approve' and existing_from>=day_at))
    then raise invalid_parameter_value;end if;
   insert into authority_enrolment_private.change_events values(org,n+1,n+1,map_no,pack.profile,pack.revision,
    rid,p_command,auth.uid(),default,src,cite,words,msg,first_day,later_day,jsonb_array_length(learners));
  else
   select * into proposed from authority_enrolment_private.change_events
    where authority_id=org and mapping=map_no and proposal=(p_data->>'proposal')::int order by seq desc limit 1;
   if not found or proposed.revision<>pack.revision or
    (case when p_command='withdraw' then proposed.action<>'propose' and not (proposed.action='approve' and proposed.starts>day_at)
     else proposed.action<>'propose' or proposed.actor=auth.uid() end)
    then raise insufficient_privilege;end if;
   if p_command='approve' and (proposed.starts<day_at or not exists(select from jsonb_array_elements(sources) x
    where x->>'source_id'=proposed.source_record->>'source_id' and x->'version'=proposed.source_record->'version'
    and x->>'review_state'='checked' and x->>'status'='reference'
    and coalesce((x->>'effective_to')::date,pack.valid_until)>=proposed.existing_from))
    then raise invalid_parameter_value;end if;
   insert into authority_enrolment_private.change_events values(org,n+1,proposed.proposal,map_no,pack.profile,pack.revision,
    proposed.rule_id,p_command,auth.uid(),default,proposed.source_record,proposed.citation,proposed.wording,msg,
    proposed.starts,proposed.existing_from,jsonb_array_length(learners));
  end if;
  n:=n+1;
 end if;
 return jsonb_build_object('mapped',true,'profile',pack.profile,'zone',pack.zone,'day',day_at,'until',pack.valid_until,
  'expected',n,'register',directory->'seq','sources',sources,'rules',rules,'learners',learners,'cohort',md5(learners::text),
  'current',authority_enrolment_private.guidance_editions(org,map_no,pack.profile,pack.revision,day_at,null),
  'events',(select coalesce(jsonb_agg((to_jsonb(h)-'actor'-'authority_id')||jsonb_build_object('mine',actor=auth.uid(),
    'inScope',mapping=map_no) order by seq desc),'[]') from authority_enrolment_private.change_events h where authority_id=org),
  'history',(select coalesce(jsonb_agg(to_jsonb(d) order by captured desc),'[]') from
   (select * from authority_enrolment_private.decision_editions where enrolment_id=(p_data->>'learner')::uuid
   and exists(select from jsonb_array_elements(learners) l where l->>'id'=p_data->>'learner') order by captured desc limit 50) d));
end $$;
revoke all on function public.authority_changes(uuid,text,jsonb) from public,anon,service_role;
grant execute on function public.authority_changes(uuid,text,jsonb) to authenticated;
-- Read-only family overview. No caller-provided enrolment, role, facts or dates.
create or replace function authority_enrolment_private.family_guidance(eid uuid,expiry date)
returns jsonb language plpgsql stable set search_path='' as $$
declare
 editions jsonb; org uuid; pack authority_enrolment_private.rule_packs; base jsonb; sources jsonb; day_at date;
 flags jsonb; local_options jsonb; variants jsonb:='{}'::jsonb; question text; choices jsonb:='[]'::jsonb;
 choice jsonb; anchors jsonb:='{}'::jsonb; evaluation jsonb; map_no integer;
begin
 select e.authority_id into org from authority_enrolment_private.general_enrolments e where e.id=eid;
 select p.* into pack from authority_enrolment_private.rule_packs p
 where p.profile=(select jurisdiction from authority_enrolment_private.legislative_events
  where authority_id=org and operation in ('map','clear') order by seq desc limit 1)
 and (now() at time zone p.zone)::date between p.valid_from and p.valid_until;
 if not found or pack.revision<>1 or pack.profile='EXAMPLE' then return null;end if;
 base:=authority_enrolment_private.config_baseline(org,pack.profile,pack.revision);
 if base is null then return null;end if;
 map_no:=(base->>'mapping')::int;
 day_at:=(now() at time zone pack.zone)::date;
 sources:=authority_enrolment_private.source_context(org,pack.profile,pack.revision,day_at);
 if not exists(select from jsonb_array_elements(sources) x where x->>'status'='reference') then return null;end if;
 select coalesce(jsonb_object_agg(r->>'id',base->'settings'->(r->>'id')),'{}'),
  coalesce(jsonb_agg(jsonb_build_object('label',r->>'label','enabled',base->'settings'->(r->>'id'))),'[]')
 into flags,local_options from jsonb_array_elements(pack.rules) r where r->>'mode'='local';
 -- Precompute only supported choices. A selection never leaves the browser.
 if pack.profile in ('AU-TAS','AU-QLD') then
  question:='continuing';choices:='[true,false]';
  if pack.profile='AU-TAS' and expiry is not null then anchors:=jsonb_build_object('expiry',expiry);end if;
 elsif pack.profile='GB-ENG' then question:='special_school';choices:='[true,false]';
 elsif pack.profile='US-NY' then question:='grade';choices:='[1,2,3,4,5,6,7,8,9,10,11,12]';
 end if;
 editions:=authority_enrolment_private.guidance_editions(org,map_no,pack.profile,pack.revision,day_at,(select (claimed_at at time zone pack.zone)::date from authority_enrolment_private.general_enrolments where id=eid));
 for choice in select value from jsonb_array_elements('[null]'::jsonb||choices) loop
  evaluation:=authority_enrolment_private.evaluate_pack(pack.profile,pack.revision,day_at,
   jsonb_build_object('facts',case when choice='null'::jsonb then '{}'::jsonb else jsonb_build_object(question,choice) end,
    'local',flags,'dates',anchors));
  variants:=variants||jsonb_build_object(coalesce(choice#>>'{}','default'),(
   select coalesce(jsonb_agg(jsonb_build_object('edition',editions->(r->>'id'),'label',r->>'label','status',r->>'status','basis',r->>'basis',
    'opens',r->'opens','due',r->'due','missing',r->'missing')),'[]')
   from jsonb_array_elements(evaluation->'items') r where r->>'owner'='family' and r->>'status'<>'outside'
   and not (pack.profile='AU-VIC' and r->>'id'='area')
   and not (question is not distinct from 'grade' and choice='null'::jsonb and coalesce((r->'when') ? 'grade',false))));
 end loop;
 return jsonb_build_object('profile',pack.profile,'name',pack.jurisdiction,'zone',pack.zone,'day',day_at,
  'mapping',map_no,'revision',pack.revision,'options',local_options,'question',question,'choices',choices,'variants',variants,
  'sources',(select jsonb_agg(jsonb_build_object('title',x->>'title','url',x->>'url','state',x->>'review_state'))
    from jsonb_array_elements(sources) x where x->>'status'='reference'),
  'check',exists(select from jsonb_array_elements(sources) x where x->>'review_state'<>'checked' or x->>'operation'='flag'),
  'projection',authority_enrolment_private.pathway_projection(eid,map_no,pack.profile,pack.revision,day_at),
  'pending',(select count(*) from (select distinct on(request_no) action from authority_enrolment_private.pathway_events
   where enrolment_id=eid and mapping=map_no and revision=pack.revision order by request_no,seq desc) h
   where h.action in ('request','delegate','recall','appeal')));
end $$;
