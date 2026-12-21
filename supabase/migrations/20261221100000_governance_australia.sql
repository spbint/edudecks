-- 4.8N.1. Dates on packs describe preview availability only. All source checks start unconfirmed.
create or replace function authority_enrolment_private.valid_rule_facts(f jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare k text; v jsonb;
begin
 if jsonb_typeof(f) is distinct from 'object' then return false;end if;
 for k,v in select * from jsonb_each(f) loop
  if k in ('grade','age') then
   if jsonb_typeof(v)<>'number' or v::text !~ '^[0-9]{1,2}$' or v::int>(case when k='grade' then 13 else 25 end) then return false;end if;
  elsif k in ('continuing','selected','special_school','nsw_prior','wa_leaver','wa_new_year','nt_request','nt_change','nt_senior','act_request','previous_school','district_service','approved_exemption') then
   if jsonb_typeof(v)<>'boolean' then return false;end if;
  else return false;end if;
 end loop;
 return true;
end $$;
create or replace function authority_enrolment_private.validate_pack() returns trigger
language plpgsql set search_path='' as $$
declare r jsonb; seen text[]:='{}'; w jsonb;
begin
 if not exists(select from pg_catalog.pg_timezone_names where name=new.zone)
 or jsonb_typeof(new.rules)<>'array' or jsonb_array_length(new.rules) not between 1 and 128
 or octet_length(new.rules::text)>120000 then raise invalid_parameter_value;end if;
 for r in select * from jsonb_array_elements(new.rules) loop
  if jsonb_typeof(r)<>'object' or not (r ?& array['id','label','mode','owner','basis','module'])
   or r-array['id','label','mode','owner','basis','module','when','window','choices','handling']<>'{}'::jsonb
   or exists(select from jsonb_each(r) x where x.key not in ('when','window','choices')
      and (jsonb_typeof(x.value)<>'string' or length(btrim(x.value#>>'{}')) not between 1 and 256))
   or r->>'id' !~ '^[a-z][a-z0-9_]{0,47}$' or (r->>'id')=any(seen)
   or r->>'module' not in ('registration','guardian','eligibility','program','curriculum','adjustments',
   'attendance','hours','portfolio','progress','testing','reporting','visits','evaluation','suitability',
   'safeguarding','conditions','interventions','renewal','exemptions','appeals','correspondence','records','assurance')
   or r->>'mode' not in ('safeguard','required','local','optional','prohibited')
   or r->>'owner' not in ('platform','family','authority','officer','registrar','evaluator','council')
   or (r->>'mode'='safeguard' and (r->>'owner'<>'platform' or r ? 'when'))
   or (r->>'mode'='local' and r->>'owner' not in ('authority','officer','registrar'))
   or (r->>'mode'='optional' and r->>'owner'<>'family')
   or coalesce(r->>'handling','none') not in ('none','private','inspect','submit','attest')
   or (r->>'mode'='prohibited' and r ?| array['window','choices','handling'])
   or not authority_enrolment_private.valid_rule_facts(coalesce(r->'when','{}'))
  then raise invalid_parameter_value;end if;
  seen:=array_append(seen,r->>'id');
  if r ? 'choices' then
   if jsonb_typeof(r->'choices')<>'array' or jsonb_array_length(r->'choices') not between 2 and 12
    or exists(select from jsonb_array_elements(r->'choices') x where jsonb_typeof(x)<>'string'
     or length(btrim(x#>>'{}')) not between 1 and 100)
    or (select count(distinct value) from jsonb_array_elements(r->'choices'))<>jsonb_array_length(r->'choices')
   then raise invalid_parameter_value;end if;
  end if;
  if r ? 'window' then
   w:=r->'window';
   if jsonb_typeof(w)<>'object' or not (w ?& array['anchor','start','end'])
    or (w ? 'calculation' and (jsonb_typeof(w->'calculation')<>'string' or w->>'calculation' not in
       ('three_months_before','three_months_after','last_february_friday') or w->>'start'<>'0' or w->>'end'<>'0'))
    or w-array['anchor','start','end','calculation']<>'{}'::jsonb
    or coalesce(w->>'anchor','') not in ('expiry','registration','request','term_end','departure','school_year','change_date')
    or exists(select from jsonb_each(w) x where x.key not in ('anchor','calculation') and
      (jsonb_typeof(x.value)<>'number' or x.value::text !~ '^-?[0-9]{1,4}$'))
    or (w->>'start')::int>(w->>'end')::int then raise invalid_parameter_value;end if;
  end if;
 end loop;
 return new;
end $$;
create or replace function authority_enrolment_private.evaluate_pack(p_profile text,p_revision integer,p_day date,p_inputs jsonb)
returns jsonb language plpgsql stable set search_path='' as $$
declare p authority_enrolment_private.rule_packs; facts jsonb:=coalesce(p_inputs->'facts','{}');
 anchors jsonb:=coalesce(p_inputs->'dates','{}'); switches jsonb:=coalesce(p_inputs->'local','{}');
 r jsonb; w jsonb; k text; v jsonb; status text; reason text; missing jsonb;
 base date; opens date; due date; items jsonb:='[]'::jsonb; needs_review boolean:=false;
begin
 select * into p from authority_enrolment_private.rule_packs where profile=p_profile and revision=p_revision;
 if not found or p_day is null or not isfinite(p_day) or p_day<p.valid_from or p_day>p.valid_until
 then raise exception using errcode='PT409',message='No matching profile version for this date.';end if;
 if jsonb_typeof(p_inputs) is distinct from 'object' or octet_length(p_inputs::text)>8192
 or p_inputs-array['facts','dates','local']<>'{}'::jsonb
 or not authority_enrolment_private.valid_rule_facts(facts) or jsonb_typeof(anchors)<>'object'
 or jsonb_typeof(switches)<>'object' then raise invalid_parameter_value;end if;
 for k,v in select * from jsonb_each(facts) loop
  if not exists(select from jsonb_array_elements(p.rules) x where (x->'when') ? k) then raise invalid_parameter_value;end if;
 end loop;
 for k,v in select * from jsonb_each(anchors) loop
  if not exists(select from jsonb_array_elements(p.rules) x where x#>>'{window,anchor}'=k)
   or (v#>>'{}') is null or (v#>>'{}') !~ '^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$'
   or (v#>>'{}')::date not between date '1100-01-01' and date '9900-12-31' then raise invalid_parameter_value;end if;
 end loop;
 for k,v in select * from jsonb_each(switches) loop
  if jsonb_typeof(v)<>'boolean' or not exists(select from jsonb_array_elements(p.rules) x
    where x->>'id'=k and x->>'mode'='local') then raise insufficient_privilege;end if;
 end loop;
 for r in select * from jsonb_array_elements(p.rules) loop
  w:=r->'window'; opens:=null;due:=null;
  select coalesce(jsonb_agg(key order by key),'[]') into missing from jsonb_each(r->'when') where not facts ? key;
  if exists(select from jsonb_each(r->'when') where facts ? key and facts->key<>value) then
   status:='outside';reason:='The known facts exclude this rule.';missing:='[]';
  elsif missing<>'[]'::jsonb then status:='review';reason:='Confirm missing facts before applying this rule.';
  elsif r->>'mode'='prohibited' then status:='blocked';reason:='This request is prohibited.';
  elsif r->>'mode'='local' and not coalesce((switches->>(r->>'id'))::boolean,false) then
    status:='disabled';reason:='Local option left off.';
  elsif w is not null and not anchors ? (w->>'anchor') then
    status:='review';reason:='A date is missing.';missing:=jsonb_build_array(w->>'anchor');
  else
   status:=r->>'mode';reason:=case status when 'optional' then 'Family choice. No penalty for declining.'
    when 'local' then 'Internal authority process only.' when 'safeguard' then 'Protected platform control.'
    else 'Applies to this scenario.' end;
   if w is not null then
    base:=(anchors->>(w->>'anchor'))::date;opens:=base+(w->>'start')::int;due:=base+(w->>'end')::int;
    -- Calendar deadlines are not fixed 90-day periods. A due-only rule has no inferred opening.
    case w->>'calculation'
     when 'three_months_before' then opens:=null;due:=(base-interval '3 months')::date;
     when 'three_months_after' then due:=(base+interval '3 months')::date;
     when 'last_february_friday' then
      opens:=null;due:=make_date(extract(year from base)::int,3,1)-1;
      due:=due-((extract(isodow from due)::int+2)%7);
     else null;
    end case;
    if p_day<opens then status:='upcoming';reason:='The window has not opened.';
    elsif p_day>due then status:='review';reason:='Window passed. Refer for human review without automatic refusal.';
    elsif opens is null then status:='required';reason:='Confirm the due date against the current authority record.';
    else status:='in_window';reason:='Within the inclusive date window.';end if;
   end if;
  end if;
  if p_profile='AU-WA' and r->>'id' in ('leaving','new_year') and facts @> '{"wa_leaver":true,"wa_new_year":true}' then
   status:='review';reason:='Both timing routes were selected. Confirm the applicable date with the regional office.';opens:=null;due:=null;
  end if;
  if status='review' then needs_review:=true;end if;
  items:=items||jsonb_build_array(r||jsonb_build_object('status',status,'reason',reason,'missing',missing,'opens',opens,'due',due));
 end loop;
 return jsonb_build_object('engine',1,'preview',true,'profile',p.profile,'revision',p.revision,'zone',p.zone,
  'source',p.source,'url',p.source_url,'day',p_day,'review',needs_review,'items',items);
end $$;

-- Link the five existing research records to new reference editions. Keep past review trails intact.
insert into authority_enrolment_private.legal_sources(jurisdiction,source_id,version,previous_version,title,kind,scope_note,status,url,researched_on,review_due,amendment)
select jurisdiction,source_id,2,1,title,kind,scope_note,'reference',url,'2026-12-21','2027-03-21',
 'Australian preview source review. No change of law inferred.'
from authority_enrolment_private.legal_sources where version=1 and source_id in ('AU-NSW-KB','AU-ACT-KB','AU-SA-KB','AU-WA-KB','AU-NT-KB');
insert into authority_enrolment_private.knowledge_editions
select jurisdiction,2,source_id,2,topic,title,summary,transition_note,commencement,'2026-12-21','2027-03-21'
from authority_enrolment_private.knowledge_editions where edition=1 and source_id in ('AU-NSW-KB','AU-ACT-KB','AU-SA-KB','AU-WA-KB','AU-NT-KB');
insert into authority_enrolment_private.legal_sources(jurisdiction,source_id,version,title,kind,scope_note,status,url,researched_on,review_due) values
 ('AU-WA','AU-WA-EVAL-KB',1,'WA home educator responsibilities','guidance','Moderator meetings and progress','reference','https://www.education.wa.edu.au/home-educator-responsibilities-and-registration','2026-12-21','2027-03-21'),
 ('AU-SA','AU-SA-PLAN-KB',1,'SA home education responsibilities','guidance','Program, resources, social interaction and exemption','reference','https://www.sa.gov.au/topics/education-and-learning/schools/alternative-schooling/home-education','2026-12-21','2027-03-21'),
 ('AU-NT','AU-NT-PROGRAM-KB',1,'NT home education program','guidance','Approval, learning evidence and change notices','reference','https://nt.gov.au/learning/primary-and-secondary-students/home-education','2026-12-21','2027-03-21');

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Initial registration and renewal','Australia/Sydney','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id":"access","module":"records","label":"Restrict access to authorised records","mode":"safeguard","owner":"platform","basis":"MyLearna platform policy"},
 {"id":"application","module":"registration","label":"Apply separately for each child","basis":"Use the Home Schooling Platform. The same parent registering the child again uses renewal, including after a lapse. A different applicant uses initial registration.","handling":"submit","owner":"family","mode":"required"},
 {"id":"enrolment","module":"attendance","label":"Maintain school enrolment while awaiting initial approval","basis":"For children of compulsory school age, confirm the registration certificate before withdrawal. Discuss separate attendance exemptions with the school.","handling":"private","owner":"family","mode":"required"},
 {"id":"plan","module":"program","label":"Prepare a learner-specific plan linked to NESA syllabuses","basis":"Show how the program addresses the learner’s needs and how learning is organised and supervised. No single plan format is assumed.","handling":"inspect","owner":"family","mode":"required"},
 {"id":"tracking","module":"records","label":"Show how activities and progress will be recorded","basis":"Describe the recording and review system. Keep unrelated material private.","handling":"inspect","owner":"family","mode":"required"},
 {"id":"renewal","module":"renewal","label":"Show implementation of the previous plan for renewal","basis":"Use work or learning records in an appropriate format. Check current certificate dates. The platform accepts renewals up to 15 weeks before expiry.","handling":"inspect","owner":"family","mode":"required","when":{"nsw_prior":true}},
 {"id":"lead","module":"registration","label":"Allow 12 weeks for the registration process","basis":"Planning recommendation only. Timing may vary.","handling":"private","owner":"family","mode":"optional"}
]$rules$::jsonb from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
 where j.code='AU-NSW' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Registration and progress reporting','Australia/Sydney','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id":"access","module":"records","label":"Restrict access to authorised records","mode":"safeguard","owner":"platform","basis":"MyLearna platform policy"},
 {"id":"application","module":"registration","label":"Register for home education in the ACT","basis":"Confirm ACT residence and responsibility for the child. Check the certified document requirements in the official application.","handling":"submit","owner":"family","mode":"required"},
 {"id":"intent","module":"program","label":"Submit the initial Statement of Intent","basis":"Use the start date on the initial registration certificate. The statement is due within three calendar months.","handling":"submit","owner":"family","mode":"required","window":{"anchor":"registration","start":0,"end":0,"calculation":"three_months_after"}},
 {"id":"records","module":"records","label":"Document learning opportunities and teaching strategies","basis":"Provide a high-quality education suited to the learner. Record how the learner is supported.","handling":"private","owner":"family","mode":"required"},
 {"id":"materials","module":"records","label":"Provide requested plans or materials","basis":"Only respond to the scope of the authority request.","handling":"submit","owner":"family","mode":"required","when":{"act_request":true}},
 {"id":"progress","module":"progress","label":"Report progress once each year","basis":"Complete the Home Education Report for the applicable year. Confirm the actual report date with the authority.","handling":"submit","owner":"family","mode":"required"},
 {"id":"renewal","module":"renewal","label":"Apply in writing at least three months before expiry","basis":"Include evidence of responsibility, the written statement and progress report. Ask the team to consider a late request if necessary.","handling":"submit","owner":"family","mode":"required","when":{"continuing":true},"window":{"anchor":"expiry","start":0,"end":0,"calculation":"three_months_before"}}
]$rules$::jsonb from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
 where j.code='AU-ACT' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Home education exemption','Australia/Adelaide','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id":"access","module":"records","label":"Restrict access to authorised records","mode":"safeguard","owner":"platform","basis":"MyLearna platform policy"},
 {"id":"application","module":"exemptions","label":"Apply for a home education exemption","basis":"Start with the department’s application request. Confirm attendance arrangements and the individual exemption decision.","handling":"submit","owner":"family","mode":"required"},
 {"id":"plan","module":"program","label":"Prepare a suitable education program","basis":"Address the goals of the Australian Curriculum or a similar program.","handling":"submit","owner":"family","mode":"required"},
 {"id":"tracking","module":"evaluation","label":"Include strategies to monitor progress","basis":"Identify the tools and strategies used to assess learning.","handling":"private","owner":"family","mode":"required"},
 {"id":"resources","module":"suitability","label":"Provide resources and a suitable learning environment","basis":"Identify the resources and setting appropriate to the learner.","handling":"private","owner":"family","mode":"required"},
 {"id":"social","module":"suitability","label":"Provide opportunities for social interaction","basis":"Describe how the program provides these opportunities.","handling":"private","owner":"family","mode":"required"},
 {"id":"renewal","module":"renewal","label":"Check exemption renewal arrangements","basis":"Follow the current exemption notice and department instructions. No common expiry date is assumed.","handling":"submit","owner":"family","mode":"required","when":{"continuing":true}}
]$rules$::jsonb from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
 where j.code='AU-SA' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Home educator registration and moderation','Australia/Perth','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id":"access","module":"records","label":"Restrict access to authorised records","mode":"safeguard","owner":"platform","basis":"MyLearna platform policy"},
 {"id":"application","module":"registration","label":"Lodge registration with the regional education office","basis":"Confirm compulsory school age, administrative year level and required documents with the regional office.","handling":"submit","owner":"family","mode":"required"},
 {"id":"leaving","module":"registration","label":"Register within 14 days of leaving a WA school","basis":"Use the actual school leaving date. Check with the regional office if timing routes overlap.","handling":"submit","owner":"family","mode":"required","when":{"wa_leaver":true},"window":{"anchor":"departure","start":0,"end":14}},
 {"id":"new_year","module":"registration","label":"Register by the last Friday in February","basis":"For registration at the beginning of a new school year, select a date in the intended school year.","handling":"submit","owner":"family","mode":"required","when":{"wa_new_year":true},"window":{"anchor":"school_year","start":0,"end":0,"calculation":"last_february_friday"}},
 {"id":"plan","module":"program","label":"Provide an individual education program","basis":"Address the learner’s needs and support learning and progress.","handling":"private","owner":"family","mode":"required"},
 {"id":"moderation","module":"evaluation","label":"Arrange the first evaluation with the moderator","basis":"Contact the moderator to arrange the first meeting within three calendar months of registration.","handling":"attest","owner":"family","mode":"required","window":{"anchor":"registration","start":0,"end":0,"calculation":"three_months_after"}},
 {"id":"annual","module":"evaluation","label":"Arrange annual evaluation meetings in advance","basis":"Arrange each meeting at least 21 days before its due date. Verify the actual date with the moderator.","handling":"attest","owner":"family","mode":"required","when":{"continuing":true}}
]$rules$::jsonb from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
 where j.code='AU-WA' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Annual approval and learning evidence','Australia/Darwin','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id":"access","module":"records","label":"Restrict access to authorised records","mode":"safeguard","owner":"platform","basis":"MyLearna platform policy"},
 {"id":"application","module":"registration","label":"Obtain approval for the home education program","basis":"Keep the child enrolled and attending school pending approval. Check supporting documents for the student and learning space.","handling":"submit","owner":"family","mode":"required"},
 {"id":"plan","module":"program","label":"Attach the teaching and learning program","basis":"Use a purchased program or an accepted self-developed plan and address ACARA requirements.","handling":"submit","owner":"family","mode":"required"},
 {"id":"renewal","module":"renewal","label":"Reapply for each school year","basis":"Approval covers one school year. Check the published intake dates for the specific year.","handling":"submit","owner":"family","mode":"required","when":{"continuing":true}},
 {"id":"samples","module":"portfolio","label":"Keep learning samples for each learning area","basis":"Align evidence with approved topics and assessments. Samples may be requested. Retain privately until requested.","handling":"private","owner":"family","mode":"required"},
 {"id":"senior","module":"hours","label":"Check 25 hours of educational learning per week","basis":"For Years 11 and 12 only. Do not convert this into an annual instruction total.","handling":"private","owner":"family","mode":"required","when":{"nt_senior":true}},
 {"id":"response","module":"correspondence","label":"Respond to requests for additional information within two weeks","basis":"Confirm the request date with the unit. A late response needs human review.","handling":"submit","owner":"family","mode":"required","when":{"nt_request":true},"window":{"anchor":"request","start":0,"end":14}},
 {"id":"notice","module":"correspondence","label":"Notify program changes or cessation in writing within 14 days","basis":"Use the date of the change or discontinuation. Confirm any resulting enrolment arrangements.","handling":"submit","owner":"family","mode":"required","when":{"nt_change":true},"window":{"anchor":"change_date","start":0,"end":14}}
]$rules$::jsonb from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
 where j.code='AU-NT' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.framework_sources
select jurisdiction,1,source_id,version from authority_enrolment_private.legal_sources
 where jurisdiction in ('AU-ACT','AU-NT','AU-SA','AU-WA','AU-NSW') and status='reference';
create or replace function authority_enrolment_private.baseline_rule(region text,r jsonb,full_period boolean)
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
   else case region||'/'||(r->>'id')
    when 'AU-NSW/application' then 'entry'
    when 'AU-NSW/enrolment' then 'withdrawal'
    when 'AU-NSW/plan' then 'planning'
    when 'AU-NSW/tracking' then 'records'
    when 'AU-NSW/renewal' then 'renewal'
    when 'AU-NSW/lead' then 'timing'
    when 'AU-ACT/application' then 'entry'
    when 'AU-ACT/intent' then 'planning'
    when 'AU-ACT/records' then 'records'
    when 'AU-ACT/materials' then 'records'
    when 'AU-ACT/progress' then 'reports'
    when 'AU-ACT/renewal' then 'renewal'
    when 'AU-SA/application' then 'entry'
    when 'AU-SA/plan' then 'planning'
    when 'AU-SA/tracking' then 'records'
    when 'AU-SA/resources' then 'provision'
    when 'AU-SA/social' then 'provision'
    when 'AU-SA/renewal' then 'renewal'
    when 'AU-WA/application' then 'entry'
    when 'AU-WA/leaving' then 'entry'
    when 'AU-WA/new_year' then 'entry'
    when 'AU-WA/plan' then 'planning'
    when 'AU-WA/moderation' then 'review'
    when 'AU-WA/annual' then 'review'
    when 'AU-NT/application' then 'entry'
    when 'AU-NT/plan' then 'planning'
    when 'AU-NT/renewal' then 'renewal'
    when 'AU-NT/samples' then 'records'
    when 'AU-NT/senior' then 'weekly'
    when 'AU-NT/response' then 'notices'
    when 'AU-NT/notice' then 'notices'
    else 'unclassified' end end as topic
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
create or replace function authority_enrolment_private.harmonise(org uuid,scenario jsonb) returns jsonb
language plpgsql stable set search_path='' as $$
declare facts jsonb:=coalesce(scenario->'facts','{}'::jsonb); p authority_enrolment_private.rule_packs;
 mapped text; local_config jsonb; context_facts jsonb; anchors jsonb; flags jsonb; day_at date;
 result jsonb; entries jsonb:='[]'::jsonb; refs jsonb; profiles jsonb:='[]'::jsonb;
 full_period boolean; matrix jsonb; compare jsonb; alerts jsonb; bench jsonb; regions jsonb;
begin
 if jsonb_typeof(scenario) is distinct from 'object' or octet_length(scenario::text)>2048
  or scenario-array['facts','expiry','fullYear','profiles','registration','departure','school_year','change_date','request']<>'{}'::jsonb
  or not authority_enrolment_private.valid_rule_facts(facts)
  or facts-array['grade','continuing','selected','special_school','approved_exemption','nsw_prior','wa_leaver','wa_new_year','nt_request','nt_change','nt_senior','act_request']<>'{}'::jsonb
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
  select coalesce(jsonb_object_agg(k,v),'{}') into anchors from jsonb_each(scenario) f(k,v)
    where exists(select from jsonb_array_elements(p.rules) r where r#>>'{window,anchor}'=k);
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
 if pack.profile in ('AU-TAS','AU-QLD','AU-ACT','AU-SA','AU-NT','AU-WA') then
  question:='continuing';choices:='[true,false]';
  if pack.profile in ('AU-TAS','AU-ACT') and expiry is not null then anchors:=jsonb_build_object('expiry',expiry);end if;
 elsif pack.profile='AU-NSW' then question:='nsw_prior';choices:='[true,false]'::jsonb;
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
     when 'AU-ACT/progress' then 'Annual progress'
     when 'AU-ACT/intent' then 'Intent planning context'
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
