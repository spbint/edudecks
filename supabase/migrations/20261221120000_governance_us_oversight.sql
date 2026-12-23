-- 4.8N.3A. Availability dates govern previews only. No mappings or enrolment writes.
create or replace function authority_enrolment_private.valid_rule_facts(f jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare k text; v jsonb;
begin
 if jsonb_typeof(f) is distinct from 'object' then return false;end if;
 for k,v in select * from jsonb_each(f) loop
  if k in ('grade','age') then
   if jsonb_typeof(v)<>'number' or v::text !~ '^[0-9]{1,2}$' or v::int>(case when k='grade' then 13 else 25 end) then return false;end if;
  elsif k in ('continuing','selected','special_school','nsw_prior','wa_leaver','wa_new_year','nt_request','nt_change','nt_senior','ma_evaluation','ri_home_test','ri_online','pa_idea','ny_deficiency','ny_probation','attendance_order','sc_withdrawal','welsh_placement','welsh_roll','welsh_aln','ni_on_roll','ni_statement','act_request','previous_school','district_service','approved_exemption') then
   if jsonb_typeof(v)<>'boolean' then return false;end if;
  else return false;end if;
 end loop;
 return true;
end $$;
insert into authority_enrolment_private.legal_sources(jurisdiction,source_id,version,previous_version,title,kind,scope_note,status,url,researched_on,review_due,amendment)
select jurisdiction,source_id,2,1,title,kind,scope_note,'reference',url,'2026-12-21','2027-03-21',
 'US preview source review. No change of law inferred.'
from authority_enrolment_private.legal_sources where version=1 and source_id in ('US-MA-KB','US-PA-KB','US-RI-KB');
insert into authority_enrolment_private.knowledge_editions
select jurisdiction,2,source_id,2,topic,title,summary,transition_note,commencement,'2026-12-21','2027-03-21'
from authority_enrolment_private.knowledge_editions where edition=1 and source_id in ('US-MA-KB','US-PA-KB','US-RI-KB');
insert into authority_enrolment_private.legal_sources(jurisdiction,source_id,version,title,kind,scope_note,status,url,researched_on,review_due) values
 ('US-MA','US-MA-DESE-KB',1,'Massachusetts DESE home schooling','guidance','Resident district approval process and special education','reference','https://www.doe.mass.edu/homeschool/','2026-12-21','2027-03-21'),
 ('US-PA','US-PA-CODE-KB',1,'Pennsylvania School Code §1327.1','legislation','Time alternatives, portfolio and evaluation','reference','https://www.legis.state.pa.us/WU01/LI/LI/US/HTM/1949/0/0014.013.000.027.001..HTM','2026-12-21','2027-03-21'),
 ('US-PA','US-PA-GUIDE-KB',1,'Pennsylvania home education and private tutoring guide','guidance','Special education and portfolio records','reference','https://www.pa.gov/content/dam/copapwp-pagov/en/education/documents/instruction/home-education-and-private-tutoring/home%20education%20and%20private%20tutoring%20guide.pdf','2026-12-21','2027-03-21'),
 ('US-RI','US-RI-CODE-KB',1,'Rhode Island §16-19-2','legislation','Subjects, registers, attendance and appeals','reference','https://webserver.rilegislature.gov/statutes/title16/16-19/16-19-2.HTM','2026-12-21','2027-03-21'),
 ('US-NY','US-NY-QA-KB',1,'NYSED home instruction questions and answers','guidance','Part 100.10 implementation and assessment','reference','https://www.nysed.gov/nonpublic-schools/home-instruction-questions-and-answers','2026-12-21','2027-03-21');

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/New_York','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "approval", "module": "registration", "label": "Obtain advance approval from the resident district", "basis": "Notify the district, preferably in writing. Wait for the superintendent or school committee to approve the plan before withdrawing or starting home schooling. Notice alone is insufficient.", "owner": "family", "mode": "required"},
 {"id": "policy", "module": "correspondence", "label": "Provide local policy and approval steps", "basis": "Send the policy on notification, even if the family already supplied a plan.", "owner": "authority", "mode": "required"},
 {"id": "plan", "module": "program", "label": "Submit the proposed home schooling plan", "basis": "Follow the resident district process. Address subjects required by law, instructional materials and methods, timing, assessment and expected progress.", "owner": "family", "mode": "required", "handling": "submit"},
 {"id": "review", "module": "evaluation", "label": "Review equivalence and communicate the decision", "basis": "Compare subject coverage, quality and progress with local public schools. Approve, request clarification or changes, or decline within a reasonable time.", "owner": "authority", "mode": "required"},
 {"id": "written", "module": "correspondence", "label": "Send the decision in writing", "basis": "Written communication is preferred. The duty to communicate remains in place.", "owner": "officer", "mode": "local"},
 {"id": "visit", "module": "visits", "label": "Require a home visit without parental consent for approval", "basis": "Brunelle limits compulsory home visits as a condition of approval.", "owner": "authority", "mode": "prohibited"},
 {"id": "licence", "module": "eligibility", "label": "Require a public school educator licence for home schooling", "basis": "Public school teacher licensing and structured learning time rules do not automatically apply.", "owner": "authority", "mode": "prohibited"},
 {"id": "evaluation", "module": "adjustments", "label": "Arrange special education evaluation or re-evaluation", "basis": "Check the resident district’s evaluation duties and applicable timelines. Do not infer loss of services from home schooling.", "owner": "authority", "mode": "required", "when": {"ma_evaluation": true}}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-MA' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/New_York','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "approval", "module": "registration", "label": "Obtain local school committee approval", "basis": "Submit the proposed plan through the district. Confirm local arrangements again if the family changes districts.", "owner": "family", "mode": "required", "handling": "submit"},
 {"id": "online", "module": "program", "label": "Include online provision for committee approval", "basis": "Explain the online program within the plan for committee review.", "owner": "family", "mode": "required", "when": {"ri_online": true}},
 {"id": "attendance", "module": "attendance", "label": "Provide substantially equivalent attendance", "basis": "Compare with the applicable public school period. An identical school calendar is unnecessary. Do not impose a uniform daily timetable.", "owner": "family", "mode": "required"},
 {"id": "register", "module": "records", "label": "Maintain and return attendance registers", "basis": "Follow public school register requirements and confirm the recipients and reporting process with the district.", "owner": "family", "mode": "required", "handling": "submit"},
 {"id": "subjects", "module": "curriculum", "label": "Teach the required subjects in English", "basis": "Cover reading, writing, geography, arithmetic, US and Rhode Island history and American government to comparable depth. Additional languages are permitted.", "owner": "family", "mode": "required"},
 {"id": "progress", "module": "evaluation", "label": "Agree how progress will be assessed", "basis": "Confirm the method for all required subjects with the committee. If testing is selected, agree on its location.", "owner": "family", "mode": "required"},
 {"id": "tests", "module": "testing", "label": "Keep home test scores and progress records", "basis": "Applies when the family and committee have agreed to testing at home.", "owner": "family", "mode": "required", "when": {"ri_home_test": true}, "handling": "private"},
 {"id": "reports", "module": "reporting", "label": "Send regular reports to the designated district contact", "basis": "Use the agreed schedule and recipient. Confirm dates locally.", "owner": "family", "mode": "required", "handling": "submit"},
 {"id": "appeal", "module": "appeals", "label": "Consider review by the state education department", "basis": "An aggrieved resident may appeal the committee’s approval or refusal. Confirm the procedure with RIDE.", "owner": "family", "mode": "optional"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-RI' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/New_York','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "supervisor", "module": "guardian", "label": "Confirm supervisor eligibility", "basis": "A parent, guardian or legal custodian must hold at least a high school diploma or equivalent. Check the statutory certifications for the household and teaching arrangements.", "owner": "family", "mode": "required"},
 {"id": "filing", "module": "registration", "label": "File with the resident district superintendent", "basis": "File a notarized affidavit or unsworn declaration before starting and by 1 August annually thereafter. Attach subject objectives and required health evidence or applicable exemption documentation. Check any special education approval separately.", "owner": "family", "mode": "required", "handling": "submit", "choices": ["Notarized affidavit", "Unsworn declaration"]},
 {"id": "approval", "module": "registration", "label": "Require general district approval after complete filing", "basis": "A complete filing allows commencement. Preserve separate professional approval where applicable.", "owner": "authority", "mode": "prohibited"},
 {"id": "idea", "module": "adjustments", "label": "Obtain professional approval for the special education program", "basis": "For identified IDEA needs, address specific needs and attach approval by a qualified Pennsylvania special education teacher or eligible psychologist. Gifted identification alone does not trigger this route.", "owner": "family", "mode": "required", "when": {"pa_idea": true}},
 {"id": "duration", "module": "hours", "label": "Meet one instructional time route", "basis": "Provide 180 days or the applicable hours (900 elementary or 990 secondary). Confirm the level. These are alternatives.", "owner": "family", "mode": "required", "choices": ["180 instructional days", "900 hours at elementary level", "990 hours at secondary level"]},
 {"id": "subjects", "module": "curriculum", "label": "Cover the subjects required for the instructional level", "basis": "Use section 1327.1(c) for elementary and secondary subjects including safety and fire prevention. Check graduation credits separately.", "owner": "family", "mode": "required"},
 {"id": "portfolio", "module": "portfolio", "label": "Maintain a portfolio for the evaluator", "basis": "Log reading titles as instruction happens. Retain writing, worksheets or other work samples and applicable test results. The routine district submission is the evaluation.", "owner": "family", "mode": "required", "handling": "private"},
 {"id": "test_3", "module": "testing", "label": "Include grade 3 test results in the portfolio", "basis": "Include reading/language arts and mathematics. Use the state assessment or a permitted nationally normed test. Confirm the test administrator before testing.", "owner": "family", "mode": "required", "when": {"grade": 3}, "handling": "private"},
 {"id": "test_5", "module": "testing", "label": "Include grade 5 test results in the portfolio", "basis": "Include reading/language arts and mathematics. Use the state assessment or a permitted nationally normed test. Confirm the test administrator before testing.", "owner": "family", "mode": "required", "when": {"grade": 5}, "handling": "private"},
 {"id": "test_8", "module": "testing", "label": "Include grade 8 test results in the portfolio", "basis": "Include reading/language arts and mathematics. Use the state assessment or a permitted nationally normed test. Confirm the test administrator before testing.", "owner": "family", "mode": "required", "when": {"grade": 8}, "handling": "private"},
 {"id": "evaluation", "module": "evaluation", "label": "Arrange the annual evaluation and submit by 30 June", "basis": "Have a qualified evaluator interview the learner and review the portfolio. Send the written evaluation to the resident district by 30 June.", "owner": "family", "mode": "required", "handling": "submit"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-PA' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.framework_sources
select jurisdiction,1,source_id,version from authority_enrolment_private.legal_sources
 where (source_id in ('US-MA-KB','US-PA-KB','US-RI-KB') and version=2)
 or (source_id in ('US-MA-DESE-KB','US-PA-CODE-KB','US-PA-GUIDE-KB','US-RI-CODE-KB','US-NY-QA-KB') and version=1);

-- Retain original rule identities, snapshot history and English projection.
create or replace view authority_enrolment_private.preview_packs with (security_invoker=true) as
 select profile,revision,jurisdiction,pathway,zone,valid_from,valid_until,source,source_url,
 case when profile='GB-ENG' and revision=1 then rules||$rules$[
 {"id": "order", "module": "eligibility", "label": "Obtain council permission for a school attendance order", "basis": "If attending under an order, secure council permission before home education. This check is separate from school type.", "owner": "family", "mode": "required", "when": {"attendance_order": true}},
 {"id": "mainstream", "module": "adjustments", "label": "Require consent solely for a mainstream EHC plan", "basis": "An education, health and care plan alone does not trigger special school consent. Check orders separately.", "owner": "authority", "mode": "prohibited", "when": {"special_school": false}},
 {"id": "enquiry", "module": "suitability", "label": "Consider an informal suitability enquiry", "basis": "The council can enquire about provision. A part-time attendance arrangement requires school agreement.", "owner": "officer", "mode": "local"}
]$rules$::jsonb
 when profile='US-NY' and revision=1 then (
  select jsonb_agg(case r->>'id'
   when 'intent' then r||'{"basis":"Notify the resident superintendent by 1 July annually. For a decision to begin or a move into the district after the school year starts, notify within 14 days after beginning instruction there."}'::jsonb
   when 'plan' then r||'{"basis":"File by the later of 15 August or four weeks after receiving district materials. Include name, age, grade, required subjects and resources, instructors and evenly spaced quarterly report dates."}'::jsonb
   when 'quarterly' then r||'{"basis":"Use IHIP dates. Include hours, material covered per subject and grades or narrative progress. Explain in writing any subject below 80% of planned quarterly coverage. Confirm partial years separately."}'::jsonb
   when 'annual' then r||'{"label":"File the assessment with the fourth quarterly report","handling":"submit","basis":"Use an accepted norm-referenced test or eligible narrative. Narratives can be annual in grades 1–3 and at most every other year in 4–8. Grades 9–12 use testing. Confirm evaluator consent and prior history."}'::jsonb
   else r end order by ord) from jsonb_array_elements(rules) with ordinality t(r,ord)
 )||$rules$[
 {"id": "materials", "module": "correspondence", "label": "Provide the regulation and IHIP form", "basis": "Send both within ten business days after receipt of the notice. Assist on request. Use the district business calendar.", "owner": "authority", "mode": "required"},
 {"id": "response", "module": "evaluation", "label": "Review the individual plan and communicate any deficiencies", "basis": "Respond by the later of 31 August or ten business days after receipt. State deficiencies in writing. Review revisions by the later of 30 September or 15 days after receipt.", "owner": "authority", "mode": "required"},
 {"id": "revision", "module": "program", "label": "Correct a notified IHIP deficiency", "basis": "Submit a revised plan by the later of 15 September or 15 days after receiving the deficiency notice. Check appeal rights if disagreement continues.", "owner": "family", "mode": "required", "when": {"ny_deficiency": true}, "handling": "submit"},
 {"id": "attendance", "module": "attendance", "label": "Provide the equivalent of 180 instructional days and keep attendance", "basis": "Observe district absence policy. Make attendance records available on request. The annual grade-specific hours also apply.", "owner": "family", "mode": "required", "handling": "private"},
 {"id": "remediation", "module": "interventions", "label": "Submit a remediation plan following confirmed probation", "basis": "Address identified deficiencies with the district under section 100.10(i). Missing evidence alone does not establish probation.", "owner": "family", "mode": "required", "when": {"ny_probation": true}}
]$rules$::jsonb else rules end rules
 from authority_enrolment_private.rule_packs;

create temporary table us_validation (like authority_enrolment_private.rule_packs) on commit drop;
create trigger validate_us before insert on us_validation for each row execute function authority_enrolment_private.validate_pack();
insert into us_validation select * from authority_enrolment_private.preview_packs where profile in ('US-MA','US-NY','US-PA','US-RI');
do $$begin if (select count(*) from us_validation)<>4 then raise exception 'Incomplete oversight profiles';end if;end $$;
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
    when 'GB-SCT/suitable' then 'provision'
    when 'GB-SCT/consent' then 'withdrawal'
    when 'GB-SCT/notify' then 'notices'
    when 'GB-SCT/decision' then 'timing'
    when 'GB-SCT/reason' then 'withdrawal'
    when 'GB-SCT/contact' then 'coordination'
    when 'GB-WLS/suitable' then 'provision'
    when 'GB-WLS/notice' then 'withdrawal'
    when 'GB-WLS/consent' then 'withdrawal'
    when 'GB-WLS/school_return' then 'notices'
    when 'GB-WLS/aln' then 'assessment'
    when 'GB-WLS/curriculum' then 'curriculum'
    when 'GB-NIR/suitable' then 'provision'
    when 'GB-NIR/letter' then 'withdrawal'
    when 'GB-NIR/sa1' then 'records'
    when 'GB-NIR/support' then 'coordination'
    when 'GB-NIR/statement' then 'review'
    when 'GB-ENG/order' then 'withdrawal'
    when 'GB-ENG/mainstream' then 'withdrawal'
    when 'GB-ENG/enquiry' then 'review'
    when 'US-MA/approval' then 'entry'
    when 'US-MA/policy' then 'notices'
    when 'US-MA/plan' then 'planning'
    when 'US-MA/review' then 'review'
    when 'US-MA/written' then 'coordination'
    when 'US-MA/visit' then 'review'
    when 'US-MA/licence' then 'entry'
    when 'US-MA/evaluation' then 'assessment'
    when 'US-RI/approval' then 'entry'
    when 'US-RI/online' then 'planning'
    when 'US-RI/attendance' then 'provision'
    when 'US-RI/register' then 'records'
    when 'US-RI/subjects' then 'curriculum'
    when 'US-RI/progress' then 'review'
    when 'US-RI/tests' then 'records'
    when 'US-RI/reports' then 'notices'
    when 'US-RI/appeal' then 'review'
    when 'US-PA/supervisor' then 'entry'
    when 'US-PA/filing' then 'entry'
    when 'US-PA/approval' then 'entry'
    when 'US-PA/idea' then 'review'
    when 'US-PA/duration' then 'provision'
    when 'US-PA/subjects' then 'curriculum'
    when 'US-PA/portfolio' then 'records'
    when 'US-PA/test_3' then 'assessment'
    when 'US-PA/test_5' then 'assessment'
    when 'US-PA/test_8' then 'assessment'
    when 'US-PA/evaluation' then 'assessment'
    when 'US-NY/materials' then 'notices'
    when 'US-NY/response' then 'review'
    when 'US-NY/revision' then 'planning'
    when 'US-NY/attendance' then 'records'
    when 'US-NY/remediation' then 'review'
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
create or replace function authority_enrolment_private.evaluate_pack(p_profile text,p_revision integer,p_day date,p_inputs jsonb)
returns jsonb language plpgsql stable set search_path='' as $$
declare p authority_enrolment_private.rule_packs; facts jsonb:=coalesce(p_inputs->'facts','{}');
 anchors jsonb:=coalesce(p_inputs->'dates','{}'); switches jsonb:=coalesce(p_inputs->'local','{}');
 r jsonb; w jsonb; k text; v jsonb; status text; reason text; missing jsonb;
 base date; opens date; due date; items jsonb:='[]'::jsonb; needs_review boolean:=false;
begin
 select * into p from authority_enrolment_private.preview_packs where profile=p_profile and revision=p_revision;
 if not found or p_day is null or not isfinite(p_day) or p_day<p.valid_from or p_day>p.valid_until
 then raise exception using errcode='PT409',message='No matching profile version for this date.';end if;
 if p_profile in ('GB-ENG','US-NY') and p_day<date '2026-12-21' then
  select * into p from authority_enrolment_private.rule_packs where profile=p_profile and revision=p_revision;
 end if;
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
  or facts-array['grade','continuing','selected','special_school','approved_exemption','nsw_prior','wa_leaver','wa_new_year','nt_request','nt_change','nt_senior','ma_evaluation','ri_home_test','ri_online','pa_idea','ny_deficiency','ny_probation','attendance_order','sc_withdrawal','welsh_placement','welsh_roll','welsh_aln','ni_on_roll','ni_statement','act_request']<>'{}'::jsonb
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
 for p in select * from authority_enrolment_private.preview_packs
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
 select p.* into pack from authority_enrolment_private.preview_packs p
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
 elsif pack.profile='GB-SCT' then question:='sc_withdrawal';choices:='[true,false]';
 elsif pack.profile='GB-WLS' then question:='welsh_roll';choices:='[true,false]';
 elsif pack.profile='GB-NIR' then question:='ni_on_roll';choices:='[true,false]';
 elsif pack.profile='GB-ENG' then question:='special_school';choices:='[true,false]';
 elsif pack.profile='US-RI' then question:='ri_home_test';choices:='[true,false]';
 elsif pack.profile in ('US-NY','US-PA') then question:='grade';choices:='[1,2,3,4,5,6,7,8,9,10,11,12]';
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
