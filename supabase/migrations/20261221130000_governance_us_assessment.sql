-- 4.8N.3B. Preview availability only. Keep earlier research and decisions intact.
-- Use the local calendar day of the 21 December 06:00 UTC preview release window (20 December on the Pacific coast).
create or replace function authority_enrolment_private.valid_rule_facts(f jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare k text; v jsonb;
begin
 if jsonb_typeof(f) is distinct from 'object' then return false;end if;
 for k,v in select * from jsonb_each(f) loop
  if k='sc_route' then
   if jsonb_typeof(v)<>'number' or v::text not in ('1','2','3') then return false;end if;
  elsif k in ('grade','age') then
   if jsonb_typeof(v)<>'number' or v::text !~ '^[0-9]{1,2}$' or v::int>(case when k='grade' then 13 else 25 end) then return false;end if;
  elsif k in ('continuing','selected','special_school','nsw_prior','wa_leaver','wa_new_year','nt_request','nt_change','nt_senior','fl_notice','fl_end','nc_request','va_scope','va_probation','wa_transfer','wa_progress','or_standard','or_activity','or_request','mn_scope','mn_low','nh_trigger','wv_notice','wv_low','wv_repeat','ma_evaluation','ri_home_test','ri_online','pa_idea','ny_deficiency','ny_probation','attendance_order','sc_withdrawal','welsh_placement','welsh_roll','welsh_aln','ni_on_roll','ni_statement','act_request','previous_school','district_service','approved_exemption') then
   if jsonb_typeof(v)<>'boolean' then return false;end if;
  else return false;end if;
 end loop;
 return true;
end $$;

create temporary table assessment_refs (region text primary key,title text,url text,summary text,transition_note text) on commit drop;
insert into assessment_refs values
 ('US-FL','Florida Statutes 1002.41','https://www.flsenate.gov/Laws/Statutes/2026/1002.41','File the annual evaluation and keep the portfolio for two years.','Check termination, inspection and remedial notice dates separately.'),
 ('US-NC','NC DNPE home school requirements','https://www.doa.nc.gov/divisions/non-public-education/home-schools/requirements-recommendations','Test each year and retain results for at least one year.','Keep inspection separate from routine submission.'),
 ('US-SC','South Carolina §§59-65-40, 45 and 47','https://www.scstatehouse.gov/code/t59c065.php','Select district, SCAIHS or qualifying association oversight.','Recheck the route before carrying over testing or reporting duties.'),
 ('US-VA','Virginia Code §22.1-254.1','https://law.lis.virginia.gov/vacode/title22.1/chapter14/section22.1-254.1/','Check the qualification route and annual evidence of progress.','Apply the September 30 age exception and midyear start rules.'),
 ('US-WA','Washington RCW 28A.200.010','https://app.leg.wa.gov/rcw/default.aspx?cite=28A.200.010','File the annual declaration and retain the test or written assessment.','Forward applicable records on transfer.'),
 ('US-OR','Oregon Department of Education family guidance','https://www.oregon.gov/ode/learning-options/HomeSchool/Pages/infoforfamilies.aspx','Check grade milestones, testing exceptions and ESD requests.','Review the initial grace period and interscholastic participation.'),
 ('US-MN','Minnesota Statutes 120A.22','https://www.revisor.mn.gov/statutes/cite/120a.22','Confirm assessment scope and agree testing arrangements with the superintendent.','Check age, initial report history and accreditation before assigning assessment.'),
 ('US-ME','Maine Title 20-A §5001-A','https://legislature.maine.gov/statutes/20-A/title20-Asec5001-A.html','Assess annually and attach results to a continuation filing by September 1.','Initial written notice follows a ten calendar day rule.'),
 ('US-NH','New Hampshire RSA 193-A:3 (2026)','https://gc.nh.gov/rsa/html/XV/193-A/193-A-3.htm','Declaration is optional except for public school withdrawal or RSA 193:1-c access.','From July 1, 2026 the previous evaluation rule is repealed. Review separate funding programs.'),
 ('US-WV','West Virginia Code §18-8-1(c)','https://code.wvlegislature.gov/18-8-1/','Separate county approval from the notice route and its annual assessment.','On the notice route check grades 3, 5, 8 and 11 for June 30 submission.');
insert into authority_enrolment_private.legal_sources(jurisdiction,source_id,version,previous_version,title,kind,scope_note,status,url,researched_on,review_due,amendment)
select region,region||'-KB',2,1,title,case when region in ('US-OR','US-NC') then 'guidance' else 'legislation' end,
 summary,'reference',url,'2026-12-21','2027-03-21',transition_note from assessment_refs;
insert into authority_enrolment_private.knowledge_editions
select r.region,2,k.source_id,2,k.topic,r.title,r.summary,r.transition_note,
 case when r.region='US-NH' then date '2026-07-01' end,date '2026-12-21',date '2027-03-21'
 from assessment_refs r join authority_enrolment_private.knowledge_editions k on k.jurisdiction=r.region and k.edition=1;
insert into authority_enrolment_private.legal_sources(jurisdiction,source_id,version,title,kind,scope_note,status,url,researched_on,review_due) values
 ('US-MN','US-MN-REPORT-KB',1,'Minnesota Statutes 120A.24','legislation','Reporting dates and records','reference','https://www.revisor.mn.gov/statutes/cite/120A.24','2026-12-21','2027-03-21'),
 ('US-WA','US-WA-QUAL-KB',1,'Washington RCW 28A.225.010','legislation','Qualification alternatives and subjects','reference','https://app.leg.wa.gov/rcw/default.aspx?cite=28A.225.010','2026-12-21','2027-03-21'),
 ('US-NH','US-NH-PRIVACY-KB',1,'New Hampshire RSA 193-A:4','legislation','Privacy and program independence','reference','https://gc.nh.gov/rsa/html/XV/193-A/193-A-4.htm','2026-12-21','2027-03-21'),
 ('US-NH','US-NH-REPEAL-KB',1,'New Hampshire RSA 193-A:6 repeal','legislation','Former evaluation provision repealed July 1, 2026','reference','https://gc.nh.gov/rsa/html/XV/193-A/193-A-6.htm','2026-12-21','2027-03-21');

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/New_York','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "notice", "module": "reporting", "label": "Notify the district within 30 days of establishing the program", "basis": "Send signed written notice to the district superintendent. Confirm the home education route separately from private school and scholarship programs.", "owner": "family", "mode": "required", "handling": "submit"},
 {"id": "portfolio", "module": "records", "label": "Keep the portfolio for two years", "basis": "Log activities and reading titles as you teach. Save samples of work. Make the portfolio available for inspection on 15 days’ written notice from the superintendent or agent.", "owner": "family", "mode": "required", "handling": "private"},
 {"id": "annual", "module": "evaluation", "label": "File an annual evaluation with the district", "basis": "Choose one permitted evaluation of progress relative to ability. Check evaluator credentials and test arrangements. File a copy with the resident district.", "owner": "family", "mode": "required", "handling": "submit", "choices": ["Florida teacher review and interview", "National test administered by certified teacher", "District state test with certified teacher", "Qualified licensed psychologist", "Other agreed valid measure"]},
 {"id": "progress", "module": "interventions", "label": "Provide remedial instruction and arrange re-evaluation", "basis": "Allow one year from receipt of the written notice of insufficient progress. Re-evaluate at the end. Review continuation with the district.", "owner": "family", "mode": "required", "when": {"fl_notice": true}},
 {"id": "termination", "module": "reporting", "label": "File termination and evaluation within 30 days", "basis": "Send the written termination notice and annual evaluation to the superintendent within 30 days after ending the program.", "owner": "family", "mode": "required", "when": {"fl_end": true}, "handling": "submit"},
 {"id": "upload", "module": "conditions", "label": "Demand a routine annual portfolio upload", "basis": "The evaluation is filed annually. Portfolio inspection has a separate written notice process.", "owner": "authority", "mode": "prohibited"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-FL' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/New_York','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "notice", "module": "reporting", "label": "Notify DNPE before opening a home school", "basis": "Check instructor diploma or equivalent and wait for acknowledgment. Distinguish starting a school from adding a learner.", "owner": "family", "mode": "required", "handling": "submit"},
 {"id": "term", "module": "attendance", "label": "Teach on a regular schedule for at least nine calendar months", "basis": "Exclude holidays and vacations. Keep annual attendance and required immunisation records at the home school.", "owner": "family", "mode": "required"},
 {"id": "annual", "module": "evaluation", "label": "Arrange a nationally standardised achievement test each academic year", "basis": "Test every student in English grammar, reading, spelling and mathematics.", "owner": "family", "mode": "required"},
 {"id": "results", "module": "records", "label": "Retain scores for at least one year", "basis": "Keep results at the home school and make them available to DNPE on request.", "owner": "family", "mode": "required", "handling": "private"},
 {"id": "request", "module": "reporting", "label": "Provide requested results to DNPE", "basis": "Confirm the scope of the request. A routine annual score upload is not assumed.", "owner": "family", "mode": "required", "when": {"nc_request": true}, "handling": "submit"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-NC' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/New_York','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "common", "module": "curriculum", "label": "Provide at least 180 instructional days and cover the core subjects", "basis": "Include reading, writing, mathematics, science and social studies. Add composition and literature in grades 7–12. Confirm instructor qualifications for the selected option.", "owner": "family", "mode": "required"},
 {"id": "district", "module": "registration", "label": "Secure district approval under option 1", "basis": "Confirm parent qualifications, library access and district requirements. Provide at least 4.5 hours per instructional day excluding lunch and recess.", "owner": "family", "mode": "required", "when": {"sc_route": 1}},
 {"id": "district_report", "module": "reporting", "label": "Submit semiannual progress reports to the district", "basis": "Maintain instructional plans, work samples and evaluations. Report attendance and individual progress by subject twice a year.", "owner": "family", "mode": "required", "when": {"sc_route": 1}, "handling": "submit"},
 {"id": "district_test", "module": "evaluation", "label": "Arrange district testing for the applicable grade", "basis": "Confirm the current state testing schedule and authorised arrangements with the district under §59-65-40.", "owner": "family", "mode": "required", "when": {"sc_route": 1}},
 {"id": "scaihs", "module": "registration", "label": "Maintain SCAIHS membership and meet its academic standards", "basis": "Option 2 requires a diploma or GED and continuing compliance with association standards. Check its own filing and assessment rules.", "owner": "family", "mode": "required", "when": {"sc_route": 2}},
 {"id": "association", "module": "registration", "label": "Verify qualifying association membership", "basis": "Option 3 requires an association with at least 50 members that meets §59-65-47. Verify diploma or GED and ongoing compliance.", "owner": "family", "mode": "required", "when": {"sc_route": 3}},
 {"id": "association_report", "module": "records", "label": "Keep the plan, portfolio and semiannual reports", "basis": "Record subjects and activities, samples, attendance and individual progress. Check association reporting rules separately from option 1 district filing.", "owner": "family", "mode": "required", "when": {"sc_route": 3}, "handling": "private"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-SC' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/New_York','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "notice", "module": "reporting", "label": "Send annual notice by 15 August", "basis": "Supply the subject list and qualification evidence. For a move or midyear start notify as soon as practicable and comply within 30 days of notice.", "owner": "family", "mode": "required", "handling": "submit", "choices": ["High school diploma", "Qualified teacher", "Program of study or curriculum", "Evidence of ability to educate"]},
 {"id": "progress", "module": "evaluation", "label": "Provide progress evidence by 1 August after the school year", "basis": "Use a nationally normed composite at least in stanine four, equivalent ACT/SAT/PSAT evidence or an evaluation acceptable to the superintendent. Check letter or transcript eligibility.", "owner": "family", "mode": "required", "when": {"va_scope": true}, "handling": "submit"},
 {"id": "exception", "module": "exemptions", "label": "Apply the under-six exception to progress evidence", "basis": "Age is measured on September 30 of that school year. This exception concerns subsection C.", "owner": "authority", "mode": "required", "when": {"va_scope": false}},
 {"id": "remedy", "module": "reporting", "label": "Provide qualification evidence and a remediation plan", "basis": "For confirmed one-year probation, seek division acceptance and check the next 1 August evidence deadline. Never infer probation automatically.", "owner": "family", "mode": "required", "when": {"va_scope": true, "va_probation": true}, "handling": "submit"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-VA' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Los_Angeles','2026-12-20','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "intent", "module": "reporting", "label": "File the annual declaration of intent", "basis": "File with the applicable superintendent by 15 September or within two weeks of the start of a public school quarter, trimester or semester. Identify any certificated supervision.", "owner": "family", "mode": "required", "handling": "submit"},
 {"id": "qualification", "module": "eligibility", "label": "Confirm a home instruction qualification route", "basis": "Check RCW 28A.225.010 for supervision, required subjects and instructional time. For the credit route use 45 college quarter credits or equivalent.", "owner": "family", "mode": "required", "choices": ["Certificated supervision", "College credits", "Qualifying home instruction course", "Superintendent determination"]},
 {"id": "annual", "module": "evaluation", "label": "Arrange annual testing or a written assessment", "basis": "Use an approved standardised test with a qualified administrator or written progress assessment by a certificated person currently working in education. Keep it in the permanent records.", "owner": "family", "mode": "required", "handling": "private"},
 {"id": "transfer", "module": "reporting", "label": "Forward education records to the receiving school", "basis": "Include test or assessment records, immunisation records and other maintained instruction records on transfer.", "owner": "family", "mode": "required", "when": {"wa_transfer": true}, "handling": "submit"},
 {"id": "support", "module": "interventions", "label": "Take reasonable steps to address insufficient progress", "basis": "Review gaps in the annual result and adjust instruction accordingly.", "owner": "family", "mode": "required", "when": {"wa_progress": true}}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-WA' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Los_Angeles','2026-12-20','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "intent", "module": "reporting", "label": "Notify the Education Service District", "basis": "Use the local ESD process within ten days of withdrawal or the school year start as applicable. Check online public school enrolment separately.", "owner": "family", "mode": "required", "handling": "submit"},
 {"id": "test_3", "module": "evaluation", "label": "Arrange grade 3 testing by 15 August", "basis": "Confirm the ESD grade, initial 18-month grace period and any disability plan before assigning. Use an approved test and qualified neutral tester.", "owner": "family", "mode": "required", "when": {"grade": 3, "or_standard": true}, "handling": "private"},
 {"id": "test_5", "module": "evaluation", "label": "Arrange grade 5 testing by 15 August", "basis": "Confirm the ESD grade, initial 18-month grace period and any disability plan before assigning. Use an approved test and qualified neutral tester.", "owner": "family", "mode": "required", "when": {"grade": 5, "or_standard": true}, "handling": "private"},
 {"id": "test_8", "module": "evaluation", "label": "Arrange grade 8 testing by 15 August", "basis": "Confirm the ESD grade, initial 18-month grace period and any disability plan before assigning. Use an approved test and qualified neutral tester.", "owner": "family", "mode": "required", "when": {"grade": 8, "or_standard": true}, "handling": "private"},
 {"id": "test_10", "module": "evaluation", "label": "Arrange grade 10 testing by 15 August", "basis": "Confirm the ESD grade, initial 18-month grace period and any disability plan before assigning. Use an approved test and qualified neutral tester.", "owner": "family", "mode": "required", "when": {"grade": 10, "or_standard": true}, "handling": "private"},
 {"id": "scores", "module": "reporting", "label": "Send requested scores to the ESD", "basis": "Respond to an applicable ESD request. Keep score submission separate from taking the test.", "owner": "family", "mode": "required", "when": {"or_request": true}, "handling": "submit"},
 {"id": "sport", "module": "evaluation", "label": "Check annual interscholastic eligibility evidence", "basis": "Confirm annual testing by 15 August or the applicable work sample or portfolio pathway with the school and OSAA. Avoid duplicate assessment.", "owner": "family", "mode": "required", "when": {"or_activity": true}}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-OR' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Chicago','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "report", "module": "reporting", "label": "Check initial reporting and continuation with the district", "basis": "For covered students file by 1 October, including continuation updates. Check the 15-day deadlines for applicable withdrawal after age seven and moving out. File by 1 October after establishing a new district.", "owner": "family", "mode": "required", "handling": "submit"},
 {"id": "annual", "module": "evaluation", "label": "Agree the annual nationally normed examination with the superintendent", "basis": "Agree test, location and administration. Check ages seven through 16 and later initial reports under §120A.22 subd. 11. Confirm recognised accreditation exemptions.", "owner": "family", "mode": "required", "when": {"mn_scope": true}},
 {"id": "extra", "module": "evaluation", "label": "Obtain additional evaluation of ability and performance", "basis": "Check the total battery at or below percentile 30 or performance one grade below age peers. Confirm with the district before acting.", "owner": "family", "mode": "required", "when": {"mn_scope": true, "mn_low": true}},
 {"id": "evidence", "module": "records", "label": "Maintain applicable instruction and assessment documentation", "basis": "Keep schedules, materials and proof of testing. Check supplemental subject assessment if the test misses required subjects and the instructing parent is neither licensed nor directly supervised.", "owner": "family", "mode": "required", "when": {"mn_scope": true}, "handling": "private"},
 {"id": "digital", "module": "conditions", "label": "Make electronic reporting compulsory", "basis": "Section 120A.24 allows electronic collection but preserves a non-electronic filing route.", "owner": "authority", "mode": "prohibited"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-MN' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/New_York','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "initial", "module": "reporting", "label": "Give notice within ten calendar days of starting", "basis": "Notify resident school officials and the commissioner simultaneously. Include learner and program details and assurances of instruction and annual assessment.", "owner": "family", "mode": "required", "when": {"continuing": false}, "handling": "submit"},
 {"id": "term", "module": "curriculum", "label": "Provide at least 175 days of instruction annually", "basis": "Check all required subjects including Maine studies and computer proficiency at applicable grade levels.", "owner": "family", "mode": "required"},
 {"id": "annual", "module": "evaluation", "label": "Complete at least one accepted annual progress assessment", "basis": "Confirm any required agreement before filing notice, particularly for local testing or an advisory board. Keep the accepted results.", "owner": "family", "mode": "required", "choices": ["Standardised achievement test", "Agreed local test", "Maine certified teacher review", "Eligible support group portfolio review", "Agreed local advisory board"]},
 {"id": "continue", "module": "reporting", "label": "File continuation and assessment by 1 September", "basis": "Send the continuation letter and a copy of the previous annual assessment to resident school officials and the commissioner each subsequent year.", "owner": "family", "mode": "required", "when": {"continuing": true}, "handling": "submit"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-ME' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/New_York','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "declare", "module": "reporting", "label": "Provide a declaration for the applicable public school interaction", "basis": "RSA 193-A:3 identifies public school withdrawal and access to programs under RSA 193:1-c. Check the receiving school’s arrangements.", "owner": "family", "mode": "required", "when": {"nh_trigger": true}, "handling": "submit"},
 {"id": "choice", "module": "registration", "label": "You may choose to make a declaration", "basis": "Outside public school withdrawal or RSA 193:1-c access, a declaration is optional. Check separate education freedom account rules if applicable.", "owner": "family", "mode": "optional", "when": {"nh_trigger": false}},
 {"id": "evaluation", "module": "conditions", "label": "Require the former annual evaluation under RSA 193-A:6", "basis": "Repealed on 1 July 2026. Do not infer educational failure from absence of an assessment under this chapter.", "owner": "authority", "mode": "prohibited"},
 {"id": "calendar", "module": "conditions", "label": "Require the district calendar or hours", "basis": "Under RSA 193-A:4 the program can follow its own academic term and hours.", "owner": "authority", "mode": "prohibited"},
 {"id": "privacy", "module": "records", "label": "Protect submitted home education information", "basis": "Require written parental consent for disclosure under RSA 193-A:4 VI. Check separate ADMA or statewide assessment exceptions for student tracking.", "owner": "authority", "mode": "required"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-NH' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/New_York','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "board", "module": "registration", "label": "Follow the county board approval route", "basis": "Confirm instructor qualifications, approved location and equivalent term. Provide attendance, instruction and progress information upon the superintendent’s request.", "owner": "family", "mode": "required", "when": {"wv_notice": false}},
 {"id": "notice", "module": "reporting", "label": "Give notice and evidence of instructor qualifications", "basis": "Notify the county at commencement, no later than the start date for a public school student. Include learner details, five subject assurances and annual assessment. Notify both counties on a move and report termination.", "owner": "family", "mode": "required", "when": {"wv_notice": true}, "handling": "submit"},
 {"id": "annual", "module": "evaluation", "label": "Assess annually and retain copies for three years", "basis": "Check permitted assessment conditions, tester or reviewer qualifications and progress criteria. Keep the result even when routine filing is not due.", "owner": "family", "mode": "required", "when": {"wv_notice": true}, "handling": "private", "choices": ["Qualifying nationally normed test", "State public school testing", "Certified teacher portfolio review", "Agreed alternative assessment"]},
 {"id": "result_3", "module": "reporting", "label": "Submit grade 3 results by 30 June", "basis": "Send the assessment result to the county superintendent by 30 June of the assessment year under the notice route.", "owner": "family", "mode": "required", "when": {"grade": 3, "wv_notice": true}, "handling": "submit"},
 {"id": "result_5", "module": "reporting", "label": "Submit grade 5 results by 30 June", "basis": "Send the assessment result to the county superintendent by 30 June of the assessment year under the notice route.", "owner": "family", "mode": "required", "when": {"grade": 5, "wv_notice": true}, "handling": "submit"},
 {"id": "result_8", "module": "reporting", "label": "Submit grade 8 results by 30 June", "basis": "Send the assessment result to the county superintendent by 30 June of the assessment year under the notice route.", "owner": "family", "mode": "required", "when": {"grade": 8, "wv_notice": true}, "handling": "submit"},
 {"id": "result_11", "module": "reporting", "label": "Submit grade 11 results by 30 June", "basis": "Send the assessment result to the county superintendent by 30 June of the assessment year under the notice route.", "owner": "family", "mode": "required", "when": {"grade": 11, "wv_notice": true}, "handling": "submit"},
 {"id": "support", "module": "interventions", "label": "Begin remedial instruction for insufficient progress", "basis": "Use the confirmed annual result. On a second consecutive year provide additional evidence to the county.", "owner": "family", "mode": "required", "when": {"wv_notice": true, "wv_low": true}},
 {"id": "repeat", "module": "reporting", "label": "Provide additional evidence of appropriate instruction", "basis": "Submit to the county superintendent after a second consecutive year without acceptable progress.", "owner": "family", "mode": "required", "when": {"wv_notice": true, "wv_low": true, "wv_repeat": true}, "handling": "submit"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-WV' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.framework_sources
select jurisdiction,1,source_id,version from authority_enrolment_private.legal_sources
 where (jurisdiction in (select region from assessment_refs) and source_id=jurisdiction||'-KB' and version=2)
 or (source_id in ('US-MN-REPORT-KB','US-WA-QUAL-KB','US-NH-REPEAL-KB','US-NH-PRIVACY-KB') and version=1);
do $$begin
 if (select count(*) from authority_enrolment_private.preview_packs where profile in (select region from assessment_refs))<>10
 then raise exception 'Missing assessment profiles';end if;
end $$;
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
    when 'US-FL/notice' then 'notices'
    when 'US-FL/portfolio' then 'records'
    when 'US-FL/annual' then 'assessment'
    when 'US-FL/progress' then 'review'
    when 'US-FL/termination' then 'notices'
    when 'US-FL/upload' then 'review'
    when 'US-NC/notice' then 'notices'
    when 'US-NC/term' then 'provision'
    when 'US-NC/annual' then 'assessment'
    when 'US-NC/results' then 'records'
    when 'US-NC/request' then 'notices'
    when 'US-SC/common' then 'curriculum'
    when 'US-SC/district' then 'entry'
    when 'US-SC/district_report' then 'notices'
    when 'US-SC/district_test' then 'assessment'
    when 'US-SC/scaihs' then 'entry'
    when 'US-SC/association' then 'entry'
    when 'US-SC/association_report' then 'records'
    when 'US-VA/notice' then 'notices'
    when 'US-VA/progress' then 'assessment'
    when 'US-VA/exception' then 'assessment'
    when 'US-VA/remedy' then 'notices'
    when 'US-WA/intent' then 'notices'
    when 'US-WA/qualification' then 'entry'
    when 'US-WA/annual' then 'assessment'
    when 'US-WA/transfer' then 'notices'
    when 'US-WA/support' then 'review'
    when 'US-OR/intent' then 'notices'
    when 'US-OR/test_3' then 'assessment'
    when 'US-OR/test_5' then 'assessment'
    when 'US-OR/test_8' then 'assessment'
    when 'US-OR/test_10' then 'assessment'
    when 'US-OR/scores' then 'notices'
    when 'US-OR/sport' then 'assessment'
    when 'US-MN/report' then 'notices'
    when 'US-MN/annual' then 'assessment'
    when 'US-MN/extra' then 'assessment'
    when 'US-MN/evidence' then 'records'
    when 'US-MN/digital' then 'review'
    when 'US-ME/initial' then 'notices'
    when 'US-ME/term' then 'curriculum'
    when 'US-ME/annual' then 'assessment'
    when 'US-ME/continue' then 'notices'
    when 'US-NH/declare' then 'notices'
    when 'US-NH/choice' then 'entry'
    when 'US-NH/evaluation' then 'review'
    when 'US-NH/calendar' then 'review'
    when 'US-NH/privacy' then 'privacy'
    when 'US-WV/board' then 'entry'
    when 'US-WV/notice' then 'notices'
    when 'US-WV/annual' then 'assessment'
    when 'US-WV/result_3' then 'notices'
    when 'US-WV/result_5' then 'notices'
    when 'US-WV/result_8' then 'notices'
    when 'US-WV/result_11' then 'notices'
    when 'US-WV/support' then 'review'
    when 'US-WV/repeat' then 'notices'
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
  or facts-array['grade','sc_route','continuing','selected','special_school','approved_exemption','nsw_prior','wa_leaver','wa_new_year','nt_request','nt_change','nt_senior','fl_notice','fl_end','nc_request','va_scope','va_probation','wa_transfer','wa_progress','or_standard','or_activity','or_request','mn_scope','mn_low','nh_trigger','wv_notice','wv_low','wv_repeat','ma_evaluation','ri_home_test','ri_online','pa_idea','ny_deficiency','ny_probation','attendance_order','sc_withdrawal','welsh_placement','welsh_roll','welsh_aln','ni_on_roll','ni_statement','act_request']<>'{}'::jsonb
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
 elsif pack.profile='US-FL' then question:='fl_end';choices:='[true,false]';
 elsif pack.profile='US-NC' then question:='nc_request';choices:='[true,false]';
 elsif pack.profile='US-VA' then question:='va_scope';choices:='[true,false]';
 elsif pack.profile='US-WA' then question:='wa_transfer';choices:='[true,false]';
 elsif pack.profile='US-ME' then question:='continuing';choices:='[true,false]';
 elsif pack.profile='US-MN' then question:='mn_scope';choices:='[true,false]';
 elsif pack.profile='US-NH' then question:='nh_trigger';choices:='[true,false]';
 elsif pack.profile='US-WV' then question:='wv_notice';choices:='[true,false]';
 elsif pack.profile='US-SC' then question:='sc_route';choices:='[1,2,3]';
 elsif pack.profile in ('US-NY','US-PA','US-OR') then question:='grade';choices:='[1,2,3,4,5,6,7,8,9,10,11,12]';
 end if;
 editions:=authority_enrolment_private.guidance_editions(org,map_no,pack.profile,pack.revision,day_at,(select (claimed_at at time zone pack.zone)::date from authority_enrolment_private.general_enrolments where id=eid));
 -- For the WV notice route, precompute the grade choices without sending a learner fact.
 for choice in select value from jsonb_array_elements('[null]'::jsonb||choices||
   case when pack.profile='US-WV' then '[1,2,3,4,5,6,7,8,9,10,11,12]'::jsonb else '[]'::jsonb end) loop
  evaluation:=authority_enrolment_private.evaluate_pack(pack.profile,pack.revision,day_at,
   jsonb_build_object('facts',case when choice='null'::jsonb then '{}'::jsonb
    when pack.profile='US-WV' and jsonb_typeof(choice)='number' then jsonb_build_object('wv_notice',true,'grade',choice)
    else jsonb_build_object(question,choice) end,
    'local',flags,'dates',anchors));
  variants:=variants||jsonb_build_object(case when pack.profile='US-WV' and jsonb_typeof(choice)='number'
    then 'true-'||(choice#>>'{}') else coalesce(choice#>>'{}','default') end,(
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
    'edition',editions->(r->>'id'),'label',r->>'label','status',r->>'status','basis',r->>'basis','routes',r->'choices',
    'opens',r->'opens','due',r->'due','missing',r->'missing')),'[]')
   from jsonb_array_elements(evaluation->'items') r where r->>'owner'='family' and r->>'status'<>'outside'
   and not (pack.profile='US-WV' and jsonb_typeof(choice)<>'number' and r->'missing' ? 'grade')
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
