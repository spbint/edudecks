-- 4.8M. Internal display preferences stay in the existing delegated, dual-control ledger.
-- Absent keys on historical settings mean that the two optional prompts remain visible.
create or replace function authority_enrolment_private.config_options(rules jsonb) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('staff.peer','Peer check of draft findings','staff.handover','Internal handover checklist',
   'staff.skip_benchmark','Omit the internal capacity benchmark',
   'staff.skip_reuse','Omit staff evidence reuse prompts')
  ||coalesce((select jsonb_object_agg(r->>'id',r->>'label') from jsonb_array_elements(rules) r
    where r->>'mode'='local' and r->>'owner' in ('authority','officer','registrar')),'{}')
$$;
create or replace function authority_enrolment_private.config_diff(options jsonb,prior jsonb,candidate jsonb,allowed text[])
returns jsonb language plpgsql stable set search_path='' as $$
declare delta jsonb;
begin
 if options ?& array['staff.skip_benchmark','staff.skip_reuse'] and jsonb_typeof(candidate)='object'
  and not candidate ?| array['staff.skip_benchmark','staff.skip_reuse'] then
  if prior->>'staff.skip_benchmark'='true' or prior->>'staff.skip_reuse'='true' then raise invalid_parameter_value;end if;
  candidate:='{"staff.skip_benchmark":false,"staff.skip_reuse":false}'::jsonb||candidate;
 end if;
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

create or replace function authority_enrolment_private.config_baseline(org uuid,region text,rev integer)
returns jsonb language sql stable set search_path='' as $$
 with mapping as (select seq,jurisdiction from authority_enrolment_private.legislative_events
   where authority_id=org and operation in ('map','clear') order by seq desc limit 1)
 select jsonb_build_object('mapping',m.seq,'profile',region,'revision',rev,'options',o.labels,
   'version',coalesce(e.seq,0),'settings',(select jsonb_object_agg(k,false) from jsonb_object_keys(o.labels) k)
    ||coalesce(e.details->'settings','{}'::jsonb))
 from mapping m join authority_enrolment_private.rule_packs p on p.profile=m.jurisdiction
 cross join lateral (select authority_enrolment_private.config_options(p.rules) labels) o
 left join lateral (select seq,details from authority_enrolment_private.config_events
  where authority_id=org and mapping=m.seq and profile=region and revision=rev and operation='approve'
  order by seq desc limit 1) e on true
 where p.profile=region and p.revision=rev and (now() at time zone p.zone)::date between p.valid_from and p.valid_until
$$;

-- An explicit crosswalk, pinned to reviewed engine IDs. A shared topic does not imply equivalent obligations.
create function authority_enrolment_private.baseline_rule(region text,r jsonb,full_period boolean)
returns jsonb language sql stable set search_path='' as $$
 with classified as (
  select case
   when r->>'id'='access' and r->>'mode'='safeguard' then 'privacy'
   when region='US-NY' and r->>'id' ~ '^hours_([1-9]|1[0-2])$' then 'hours'
   when region='AU-TAS' and r->>'id'='renewal' then 'renewal'
   when region='AU-QLD' and r->>'id'='progress' or region='US-NY' and r->>'id'='quarterly' then 'reports'
   when region='AU-QLD' and r->>'id'='template' then 'templates'
   when region='AU-QLD' and r->>'id'='next_program' or region='US-NY' and r->>'id'='plan'
     or region='US-TX' and r->>'id'='planning' then 'planning'
   when region='AU-VIC' and r->>'id'='area' or region='GB-ENG' and r->>'id'='curriculum' then 'curriculum'
   when region='AU-VIC' and r->>'id'='review' then 'review'
   when region='AU-VIC' and r->>'id'='review_meeting' then 'coordination'
   when region='GB-ENG' and r->>'id'='suitable' then 'provision'
   when region='GB-ENG' and r->>'id'='withdrawal' then 'withdrawal'
   when region='US-TX' and r->>'id'='agency' or region='US-NY' and r->>'id'='intent' then 'entry'
   when region='US-NY' and r->>'id'='annual' then 'assessment'
   else 'unclassified' end as topic
 ), detail as (
  select topic,case when topic='reports' then case region when 'US-NY' then 4 else 1 end
    when topic='hours' then case when (r#>>'{when,grade}')::int<=6 then 900 else 990 end end as amount
  from classified
 )
 select r||jsonb_build_object('topic',topic,'profile',region,
  'status',case when topic='unclassified' then 'review'
   when amount is not null and not full_period and r->>'status'='required' then 'review' else r->>'status' end,
  'reason',case when topic='unclassified' then 'New rule needs classification.'
    when amount is not null and not full_period and r->>'status'='required' then 'Confirm the reporting period and any partial-year arrangements.'
    else r->>'reason' end,
  'quantity',case when full_period and r->>'status'='required' then amount end,
  'unit',case topic when 'reports' then 'reports per full year' when 'hours' then 'instructional hours per full year' end)
 from detail
$$;

create function authority_enrolment_private.harmonise(org uuid,scenario jsonb) returns jsonb
language plpgsql stable set search_path='' as $$
declare facts jsonb:=coalesce(scenario->'facts','{}'::jsonb); p authority_enrolment_private.rule_packs;
 mapped text; local_config jsonb; context_facts jsonb; anchors jsonb; flags jsonb; day_at date;
 result jsonb; entries jsonb:='[]'::jsonb; refs jsonb; profiles jsonb:='[]'::jsonb;
 full_period boolean; matrix jsonb; compare jsonb; alerts jsonb; bench jsonb; regions jsonb;
begin
 if jsonb_typeof(scenario) is distinct from 'object' or octet_length(scenario::text)>2048
  or scenario-array['facts','expiry','fullYear','profiles']<>'{}'::jsonb
  or not authority_enrolment_private.valid_rule_facts(facts)
  or facts-array['grade','continuing','selected','special_school','approved_exemption']<>'{}'::jsonb
  or (facts ? 'grade' and (facts->>'grade')::int not between 1 and 12)
  or (scenario ? 'fullYear' and jsonb_typeof(scenario->'fullYear')<>'boolean')
  or (scenario ? 'expiry' and jsonb_typeof(scenario->'expiry')<>'string')
 then raise invalid_parameter_value;end if;
 compare:=coalesce(scenario->'profiles','[]'::jsonb);
 if jsonb_typeof(compare)<>'array' or jsonb_array_length(compare)>63 or exists(
   select from jsonb_array_elements_text(compare) x where not exists(
    select from authority_enrolment_private.jurisdictions j where j.code=x))
 then raise invalid_parameter_value;end if;
 full_period:=coalesce((scenario->>'fullYear')::boolean,false);
 select jurisdiction into mapped from authority_enrolment_private.legislative_events
  where authority_id=org and operation in ('map','clear') order by seq desc limit 1;
 local_config:=authority_enrolment_private.config_baseline(org,mapped,1);
 for p in select * from authority_enrolment_private.rule_packs
  where revision=1 and profile<>'EXAMPLE' and (now() at time zone zone)::date between valid_from and valid_until order by profile loop
  day_at:=(now() at time zone p.zone)::date;
  select coalesce(jsonb_object_agg(k,v),'{}') into context_facts from jsonb_each(facts) f(k,v)
   where exists(select from jsonb_array_elements(p.rules) r where (r->'when') ? k);
  anchors:=case when p.profile='AU-TAS' and scenario ? 'expiry' then jsonb_build_object('expiry',scenario->'expiry') else '{}'::jsonb end;
  select coalesce(jsonb_object_agg(k,v),'{}') into flags from jsonb_each(local_config->'settings') f(k,v)
   where p.profile=mapped and exists(select from jsonb_array_elements(p.rules) r where r->>'id'=k and r->>'mode'='local');
  result:=authority_enrolment_private.evaluate_pack(p.profile,p.revision,day_at,
   jsonb_build_object('facts',context_facts,'dates',anchors,'local',flags));
  refs:=authority_enrolment_private.source_context(org,p.profile,p.revision,day_at);
  profiles:=profiles||jsonb_build_array(jsonb_build_object('code',p.profile,'day',day_at,'revision',p.revision,
   'sources',(select jsonb_agg(jsonb_build_object('title',v->>'title','url',v->>'url','state',v->>'review_state',
     'version',v->'version')) from jsonb_array_elements(refs) v)));
  if jsonb_array_length(compare)=0 or compare ? p.profile then
   entries:=entries||(select jsonb_agg(authority_enrolment_private.baseline_rule(p.profile,r,full_period))
    from jsonb_array_elements(result->'items') r);
  end if;
 end loop;
 -- Only matched quantities, never additive. Unknown, out-of-scope and partial year rows cannot win.
 select coalesce(jsonb_agg(x order by x->>'topic',x->>'profile',x->>'id'),'[]') into matrix
 from jsonb_array_elements(entries) x where x->>'status'<>'outside';
 select coalesce(jsonb_agg(jsonb_build_object('topic',topic,'unit',unit,'maximum',peak,'contributors',contributors)
  order by topic),'[]') into bench from (
   select x->>'topic' topic,x->>'unit' unit,max((x->>'quantity')::int) peak,
    jsonb_object_agg(x->>'profile',x->'quantity') contributors
   from jsonb_array_elements(matrix) x where x->>'status'='required' and x->>'quantity' is not null
   group by 1,2) b;
 select coalesce(jsonb_agg(jsonb_build_object('topic',a->>'topic','origin',a->>'profile','destination',b->>'profile',
  'originLabel',a->>'label','destinationLabel',b->>'label','kind',case b->>'mode'
   when 'prohibited' then 'blocked transfer' else 'family choice' end) order by a->>'profile',b->>'profile'),'[]')
 into alerts from jsonb_array_elements(matrix) a cross join jsonb_array_elements(matrix) b
 where a->>'topic'=b->>'topic' and a->>'profile'<>b->>'profile' and a->>'mode'='required'
  and a->>'status' in ('required','in_window','upcoming') and b->>'mode' in ('prohibited','optional');
 select jsonb_agg(jsonb_build_object('code',k->>'jurisdiction','name',k->>'name','topic',k->>'topic',
   'summary',k->>'summary','url',k->>'url','confidence',k->>'confidence','health',k->>'health') order by k->>'name')
 into regions from jsonb_array_elements(authority_enrolment_private.coverage(org)) k;
 return jsonb_build_object('preview',true,'enforceable',false,'profiles',profiles,'regions',regions,
 'local',local_config,'rows',matrix,'alerts',alerts,'benchmarks',case when local_config#>>'{settings,staff.skip_benchmark}'='true'
 then '[]'::jsonb else bench end);
end $$;
revoke all on function authority_enrolment_private.baseline_rule(text,jsonb,boolean),
 authority_enrolment_private.harmonise(uuid,jsonb) from public,anon,authenticated,service_role;
create function public.authority_harmonisation(p_authority_id uuid,p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
 perform authority_enrolment_private.require_admin(p_authority_id);
 if not exists(select from authority_enrolment_private.staff where authority_id=p_authority_id
  and user_id=auth.uid() and active and is_registrar) then raise insufficient_privilege;end if;
 return authority_enrolment_private.harmonise(p_authority_id,p_data);
end $$;
revoke all on function public.authority_harmonisation(uuid,jsonb) from public,anon,service_role;
grant execute on function public.authority_harmonisation(uuid,jsonb) to authenticated;

-- Support labels only. Keep the original pairing, variant and exemption checks.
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
   select coalesce(jsonb_agg(jsonb_build_object('reuse',case when r->>'status'='required' and r->>'mode'='required'
    and coalesce(r->>'handling','') not in ('private','inspect') then
    case pack.profile||'/'||(r->>'id')
     when 'US-NY/plan' then 'Individual plan context'
     when 'US-NY/quarterly' then 'Quarterly progress'
     when 'US-NY/annual' then 'Annual assessment context'
     when 'AU-QLD/progress' then 'Annual progress'
     when 'AU-QLD/next_program' then 'Next program planning'
     when 'GB-ENG/suitable' then 'Examples of provision' end end,
    'edition',editions->(r->>'id'),'label',r->>'label','status',r->>'status','basis',r->>'basis',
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
