-- 4.8N.3D. These local dates describe preview availability, not statutory commencement.
-- New research editions only. Preserve existing mappings, review history and family obligations.
create or replace function authority_enrolment_private.valid_rule_facts(f jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare k text; v jsonb;
begin
 if jsonb_typeof(f) is distinct from 'object' then return false;end if;
 for k,v in select * from jsonb_each(f) loop
  if k in ('az_route','ia_route','nj_route') then
   if jsonb_typeof(v)<>'number' or v::text !~ '^[1-5]$' or
      v::int > (case k when 'nj_route' then 3 when 'ia_route' then 4 else 5 end)
    then return false;end if;
  elsif k='sc_route' then
   if jsonb_typeof(v)<>'number' or v::text not in ('1','2','3') then return false;end if;
  elsif k in ('grade','age') then
   if jsonb_typeof(v)<>'number' or v::text !~ '^[0-9]{1,2}$' or v::int>(case when k='grade' then 13 else 25 end) then return false;end if;
  elsif k in ('continuing','selected','special_school','nsw_prior','wa_leaver','wa_new_year','nt_request','nt_change','nt_senior','fl_notice','fl_end','nc_request','va_scope','va_probation','wa_transfer','wa_progress','or_standard','or_activity','or_request','mn_scope','mn_low','nh_trigger','wv_notice','wv_low','wv_repeat','us_move','ar_late','hi_change','la_bese','md_local','md_change','ne_late','nd_exception','oh_withdraw','wi_late','ga_test','ak_independent','in_transfer','in_high','in_request','ia_request','ia_midyear','mi_nonpublic','mo_under16','mo_withdraw','ut_first','wy_esa','ma_evaluation','ri_home_test','ri_online','pa_idea','ny_deficiency','ny_probation','attendance_order','sc_withdrawal','welsh_placement','welsh_roll','welsh_aln','ni_on_roll','ni_statement','act_request','previous_school','district_service','approved_exemption') then
   if jsonb_typeof(v)<>'boolean' then return false;end if;
  else return false;end if;
 end loop;
 return true;
end $$;

create temporary table independent_refs (region text primary key,title text,url text,summary text,transition_note text) on commit drop;
insert into independent_refs values
 ('US-AK','Alaska Statutes §14.30.010(b)(12)','https://www.akleg.gov/statutesPDF/Title-14.pdf#page=186','Identify home instruction by the parent or legal guardian.','Check district correspondence enrolment separately.'),
 ('US-AZ','Arizona Revised Statutes §15-802','https://www.azleg.gov/viewdocument/?docName=http%3A%2F%2Fwww.azleg.gov%2Fars%2F15%2F00802.htm','Separate initial, interrupted, deferred and scholarship arrangements.','Start, resumption and termination have distinct county filings.'),
 ('US-ID','Idaho Department of Education home schooling','https://www.sde.idaho.gov/about-us/departments/school-choice/home-school/','Check private instruction and subject coverage without routine state registration.','Distinguish private instruction from public virtual enrolment.'),
 ('US-IL','Illinois State Board of Education home schooling','https://www.isbe.net/Documents/Illinois-Homeschooling.pdf','Check the six branches of instruction in English.','Separate voluntary notification from school withdrawal.'),
 ('US-IN','Indiana DOE home school information','https://www.in.gov/doe/students/homeschool-information/','Keep attendance and check equivalent instruction. State registration is voluntary.','Count prior attendance when transferring midyear.'),
 ('US-IA','Iowa Department of Education private instruction options','https://educate.iowa.gov/pk-12/educational-choice/homeschooling','Confirm IPI or the specific CPI route before assigning filings.','Check reporting choices and service requests separately.'),
 ('US-MI','Michigan Department of Education exemption (f)','https://www.michigan.gov/mde/services/flexible-learning/options/nonpub-home/home-school-information/exemption-f-home-school','Identify whether the family is relying solely on exemption (f).','Check exemption (a) and service eligibility separately.'),
 ('US-MO','Missouri Revised Statutes §167.012','https://revisor.mo.gov/main/OneSection.aspx?section=167.012','Review ordinary home school qualifications, age and evidence alternatives.','Do not carry subsection 2 requirements forward from age 16.'),
 ('US-NJ','New Jersey Department of Education home schooling FAQ','https://www.nj.gov/education/safety/nontraditional/faq_homeschool.shtml','Check equivalent instruction and the two specific notification circumstances.','Return to school and transfer procedures require separate review.'),
 ('US-OK','Oklahoma Department of Education home school guidance','https://oklahoma.gov/education/services/school-choice/home-school.html','Review good faith and equivalent instruction.','Keep recommended planning practices voluntary.'),
 ('US-UT','Utah State Board of Education home school guidance','https://schools.utah.gov/parent/homeschool','Check the one-time notice and the district receipt.','Do not create an annual affidavit or attendance return.'),
 ('US-WY','Wyoming Department of Education home schooling','https://edu.wyoming.gov/parents/homeschooling/','Check progressive instruction in the basic academic subjects.','District curriculum submission ended on 1 July 2025. Review ESA participation separately.');
insert into authority_enrolment_private.legal_sources(jurisdiction,source_id,version,previous_version,title,kind,scope_note,status,url,researched_on,review_due,amendment)
select region,region||'-KB',2,1,title,case when region not in ('US-AK','US-AZ','US-MO') then 'guidance' else 'legislation' end,
 summary,'reference',url,'2026-12-21','2027-03-21',transition_note from independent_refs;
insert into authority_enrolment_private.knowledge_editions
select r.region,2,k.source_id,2,k.topic,r.title,r.summary,r.transition_note,
 case when r.region='US-WY' then date '2025-07-01' end,date '2026-12-21',date '2027-03-21'
 from independent_refs r join authority_enrolment_private.knowledge_editions k on k.jurisdiction=r.region and k.edition=1;
insert into authority_enrolment_private.legal_sources(jurisdiction,source_id,version,title,kind,scope_note,status,url,researched_on,review_due) values
 ('US-AZ','US-AZ-ROUTE-KB',1,'Identity evidence under §15-828','legislation','Identity evidence under §15-828','reference','https://www.azleg.gov/viewdocument/?docName=http%3A%2F%2Fwww.azleg.gov%2Fars%2F15%2F00828.htm','2026-12-21','2027-03-21'),
 ('US-ID','US-ID-ROUTE-KB',1,'Idaho Code §33-202','legislation','Idaho Code §33-202','reference','https://legislature.idaho.gov/statutesrules/idstat/Title33/T33CH2/SECT33-202/','2026-12-21','2027-03-21'),
 ('US-IN','US-IN-ROUTE-KB',1,'Indiana withdrawal and attendance guidance','guidance','Indiana withdrawal and attendance guidance','reference','https://www.in.gov/doe/students/homeschool-information/homeschool-help-sheet','2026-12-21','2027-03-21'),
 ('US-IA','US-IA-ROUTE-KB',1,'Iowa private instruction handbook','guidance','Iowa private instruction handbook','reference','https://educate.iowa.gov/media/7743/download?inline=','2026-12-21','2027-03-21'),
 ('US-MI','US-MI-ROUTE-KB',1,'Michigan nonpublic and home school guidance','guidance','Michigan nonpublic and home school guidance','reference','https://www.michigan.gov/-/media/Project/Websites/mde/Flexible-Learning-Options/homeschool/Homeschooling-in-Michigan.pdf','2026-12-21','2027-03-21'),
 ('US-MO','US-MO-ROUTE-KB',1,'Missouri withdrawal under §167.042','legislation','Missouri withdrawal under §167.042','reference','https://revisor.mo.gov/main/OneSection.aspx?section=167.042','2026-12-21','2027-03-21'),
 ('US-WY','US-WY-ROUTE-KB',1,'Wyoming HB0046 summary','guidance','Wyoming HB0046 summary','reference','https://wyoleg.gov/2025/Summaries/HB0046.pdf','2026-12-21','2027-03-21');

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Anchorage','2026-12-20','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "parent", "module": "eligibility", "label": "Confirm instruction at home by the parent or legal guardian", "basis": "This is the independent home education exception under AS 14.30.010(b)(12). Check separately if another arrangement is providing instruction.", "owner": "family", "mode": "required", "when": {"ak_independent": true}},
 {"id": "district", "module": "conditions", "label": "Require district correspondence enrolment for the independent exception", "basis": "District correspondence is a separate route. Do not import its enrolment or funding conditions.", "owner": "authority", "mode": "prohibited", "when": {"ak_independent": true}},
 {"id": "samples", "module": "records", "label": "Keep examples of learning if useful", "basis": "These examples are a private planning aid. No upload or routine review is created.", "owner": "family", "mode": "optional", "when": {"ak_independent": true}, "handling": "private"},
 {"id": "other", "module": "eligibility", "label": "Check the actual education arrangement", "basis": "Identify whether the learner is enrolled in correspondence, private school or another arrangement. This preview covers the independent exception only.", "owner": "officer", "mode": "required", "when": {"ak_independent": false}}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-AK' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Phoenix','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "affidavit", "module": "reporting", "label": "File the affidavit of intent within 30 days of starting or resuming", "basis": "Send the required child, school and custodian details to the county school superintendent. Resuming after termination triggers a fresh affidavit.", "owner": "family", "mode": "required", "window": {"anchor": "us_start", "start": 0, "end": 30}, "when": {"az_route": 1}, "handling": "submit"},
 {"id": "identity", "module": "reporting", "label": "Provide identity and age evidence within 30 days of starting", "basis": "Use the county process under §15-828. Check the certified birth record and permitted alternatives directly with the county. Keep identity documents out of this preview.", "owner": "family", "mode": "required", "window": {"anchor": "us_start", "start": 0, "end": 30}, "when": {"az_route": 1}, "handling": "submit"},
 {"id": "subjects_1", "module": "curriculum", "label": "Cover the required subjects", "basis": "Include reading, grammar, mathematics, social studies and science. Confirm compulsory attendance age and the applicable exception.", "owner": "family", "mode": "required", "when": {"az_route": 1}},
 {"id": "subjects_2", "module": "curriculum", "label": "Cover the required subjects", "basis": "Include reading, grammar, mathematics, social studies and science. Confirm compulsory attendance age and the applicable exception.", "owner": "family", "mode": "required", "when": {"az_route": 2}},
 {"id": "renew", "module": "conditions", "label": "Demand an annual affidavit for uninterrupted instruction", "basis": "Section 15-802(C) distinguishes uninterrupted instruction from termination and resumption.", "owner": "authority", "mode": "prohibited", "when": {"az_route": 2}},
 {"id": "end", "module": "reporting", "label": "Notify the county within 30 days of termination", "basis": "Use the date ordinary home instruction stopped. Check the separate filing if education resumes.", "owner": "family", "mode": "required", "window": {"anchor": "us_exit", "start": 0, "end": 30}, "when": {"az_route": 3}, "handling": "submit"},
 {"id": "defer", "module": "reporting", "label": "File the affidavit stating the intention to delay instruction", "basis": "Confirm the child is under eight on 1 September and the custodian intends to defer until age eight. Confirm the county process separately from a start-date filing.", "owner": "family", "mode": "required", "when": {"az_route": 4}, "handling": "submit"},
 {"id": "esa", "module": "eligibility", "label": "Check the signed scholarship agreement", "basis": "The empowerment scholarship account has a separate statutory route. Confirm contract obligations with the department before applying ordinary homeschool requirements.", "owner": "officer", "mode": "required", "when": {"az_route": 5}},
 {"id": "esa_filing", "module": "conditions", "label": "Assign the ordinary affidavit solely for an ESA agreement", "basis": "Do not merge ordinary homeschooling and the signed scholarship arrangement.", "owner": "authority", "mode": "prohibited", "when": {"az_route": 5}}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-AZ' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Boise','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "subjects", "module": "curriculum", "label": "Provide private instruction in the usual public school subjects", "basis": "For a resident aged seven to under sixteen at district school commencement, arrange instruction by or at the direction of the parent or guardian. Check the applicable instructional period.", "owner": "family", "mode": "required"},
 {"id": "register", "module": "conditions", "label": "Require routine state registration for private home instruction", "basis": "Idaho provides no homeschool sign-up process. A public virtual school follows a different enrolment route.", "owner": "authority", "mode": "prohibited"},
 {"id": "text", "module": "conditions", "label": "Prescribe a state home school curriculum", "basis": "Subject coverage does not give the district a general right to select home materials.", "owner": "authority", "mode": "prohibited"},
 {"id": "plan", "module": "records", "label": "Keep a private subject plan", "basis": "Track coverage and examples if helpful for later placement.", "owner": "family", "mode": "optional", "handling": "private"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-ID' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Chicago','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "subjects", "module": "curriculum", "label": "Teach the six branches in English", "basis": "Provide education corresponding to public school instruction for the learner’s age and attainment. Cover language arts, mathematics, biological and physical sciences, social sciences, fine arts and physical development and health.", "owner": "family", "mode": "required"},
 {"id": "notice", "module": "records", "label": "Consider voluntary regional notification", "basis": "A voluntary form is separate from arranging a withdrawal with the previous school. Confirm the correct local contact.", "owner": "family", "mode": "optional"},
 {"id": "permit", "module": "conditions", "label": "Require state homeschool registration or curriculum approval", "basis": "The State Board does not approve individual homeschool curricula.", "owner": "authority", "mode": "prohibited"},
 {"id": "time", "module": "conditions", "label": "Set a public school day or hour minimum for home instruction", "basis": "Check educational equivalence. A fixed public school attendance schedule is not the test for this route.", "owner": "authority", "mode": "prohibited"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-IL' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Indiana/Indianapolis','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "term", "module": "attendance", "label": "Provide 180 instructional days", "basis": "Count days already attended at the former school in a midyear transfer. Choose the instructional calendar and day length.", "owner": "family", "mode": "required"},
 {"id": "subjects", "module": "curriculum", "label": "Provide equivalent instruction in English", "basis": "Plan education equivalent to local public school instruction. Confirm compulsory age and transfer status.", "owner": "family", "mode": "required"},
 {"id": "attendance", "module": "records", "label": "Maintain attendance records", "basis": "Use a format suitable for verification. Keep records on hand for an authorised request.", "owner": "family", "mode": "required", "handling": "private"},
 {"id": "request", "module": "reporting", "label": "Provide attendance records on a valid request", "basis": "Confirm the requesting public superintendent or state attendance officer. Do not schedule periodic uploads.", "owner": "family", "mode": "required", "when": {"in_request": true}, "handling": "submit"},
 {"id": "transfer", "module": "reporting", "label": "Notify the previous public school about withdrawal", "basis": "Coordinate the transfer with the school in writing. A homeschool registration number is not a prerequisite.", "owner": "family", "mode": "required", "when": {"in_transfer": true}, "handling": "submit"},
 {"id": "high", "module": "reporting", "label": "Complete the high school withdrawal form", "basis": "Confirm the withdrawal to an Indiana non-accredited nonpublic school under IC 20-33-2-28.6. This is separate from state registration.", "owner": "family", "mode": "required", "when": {"in_high": true}, "handling": "submit"},
 {"id": "registration", "module": "records", "label": "Report homeschool enrolment to the state if desired", "basis": "Indiana DOE provides a voluntary registration form. Declining does not remove the attendance record obligation.", "owner": "family", "mode": "optional"},
 {"id": "number", "module": "conditions", "label": "Make a state homeschool number a condition of instruction", "basis": "Voluntary registration cannot be used as a permission requirement.", "owner": "authority", "mode": "prohibited"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-IN' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Chicago','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "subjects", "module": "curriculum", "label": "Provide independent private instruction in the core areas", "basis": "For unaccredited IPI, cover mathematics, reading and language arts, science and social studies. Check eligibility under Iowa Code 299A.1.", "owner": "family", "mode": "required", "when": {"ia_route": 1}},
 {"id": "request", "module": "reporting", "label": "Respond to a qualifying written IPI request", "basis": "For a request from the relevant superintendent or department director, identify the instructor, location, responsible authority and participating students through the official channel.", "owner": "family", "mode": "required", "when": {"ia_route": 1, "ia_request": true}, "handling": "submit"},
 {"id": "ipi_form", "module": "conditions", "label": "Require routine CPI Form A under independent private instruction", "basis": "An authorised written IPI request is a separate process.", "owner": "authority", "mode": "prohibited", "when": {"ia_route": 1}},
 {"id": "term_2", "module": "attendance", "label": "Provide at least 148 days and 37 days in each school quarter", "basis": "Check each quarter separately. Maintain adequate progress on the selected competent private instruction route.", "owner": "family", "mode": "required", "when": {"ia_route": 2}},
 {"id": "term_3", "module": "attendance", "label": "Provide at least 148 days and 37 days in each school quarter", "basis": "Check each quarter separately. Maintain adequate progress on the selected competent private instruction route.", "owner": "family", "mode": "required", "when": {"ia_route": 3}},
 {"id": "term_4", "module": "attendance", "label": "Provide at least 148 days and 37 days in each school quarter", "basis": "Check each quarter separately. Maintain adequate progress on the selected competent private instruction route.", "owner": "family", "mode": "required", "when": {"ia_route": 4}},
 {"id": "supervision", "module": "program", "label": "Confirm licensed provision or supervision under CPI option 1", "basis": "Confirm the practitioner’s Iowa qualifications and supervision arrangements. Check assistance program admission separately.", "owner": "family", "mode": "required", "when": {"ia_route": 2}},
 {"id": "form_2", "module": "reporting", "label": "Submit CPI Form A by 1 September", "basis": "File with the resident district. Check dual enrolment and any separate home school assistance program application deadline.", "owner": "family", "mode": "required", "window": {"anchor": "us_year", "start": 0, "end": 0, "calculation": "09-01"}, "when": {"ia_route": 2, "ia_midyear": false}, "handling": "submit"},
 {"id": "move_2", "module": "reporting", "label": "File Form A promptly after a move or removal from accredited school", "basis": "Complete as fully as possible within 14 calendar days of the event and finish within 30 calendar days. Verify any parallel service request.", "owner": "family", "mode": "required", "when": {"ia_route": 2, "ia_midyear": true}, "handling": "submit"},
 {"id": "form_4", "module": "reporting", "label": "Submit CPI Form A by 1 September", "basis": "File with the resident district. Check dual enrolment and any separate home school assistance program application deadline.", "owner": "family", "mode": "required", "window": {"anchor": "us_year", "start": 0, "end": 0, "calculation": "09-01"}, "when": {"ia_route": 4, "ia_midyear": false}, "handling": "submit"},
 {"id": "move_4", "module": "reporting", "label": "File Form A promptly after a move or removal from accredited school", "basis": "Complete as fully as possible within 14 calendar days of the event and finish within 30 calendar days. Verify any parallel service request.", "owner": "family", "mode": "required", "when": {"ia_route": 4, "ia_midyear": true}, "handling": "submit"},
 {"id": "opt_out", "module": "conditions", "label": "Require routine Form A or progress submission on CPI 2 without reporting", "basis": "Revisit the selected route before requesting dual enrolment or school services.", "owner": "authority", "mode": "prohibited", "when": {"ia_route": 3}},
 {"id": "evaluation", "module": "evaluation", "label": "Arrange the applicable annual evaluation by 31 May", "basis": "For option 2 with dual enrolment or elected reporting, confirm age, baseline and evaluation applicability. Check the approved assessment options with the district.", "owner": "family", "mode": "required", "when": {"ia_route": 4}},
 {"id": "results", "module": "reporting", "label": "Submit the applicable annual evaluation and results by 1 August", "basis": "Confirm evaluation eligibility and send the appropriate result, portfolio review or accepted correspondence record to the resident district.", "owner": "family", "mode": "required", "when": {"ia_route": 4}, "handling": "submit"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-IA' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Detroit','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "subjects", "module": "curriculum", "label": "Provide an organised home program under exemption (f)", "basis": "The parent or guardian teaches reading, spelling, mathematics, science, history, civics, literature, writing and English grammar.", "owner": "family", "mode": "required", "when": {"mi_nonpublic": false}},
 {"id": "report", "module": "conditions", "label": "Require nonpublic school reporting solely under exemption (f)", "basis": "Confirm whether the family has also elected exemption (a) before seeking a nonpublic report.", "owner": "authority", "mode": "prohibited", "when": {"mi_nonpublic": false}},
 {"id": "nonpublic", "module": "reporting", "label": "Confirm the nonpublic reporting process under exemption (a)", "basis": "Include combined (a) and (f) arrangements. Verify current membership reporting with MDE and review teacher eligibility, any exemptions and auxiliary service requirements.", "owner": "family", "mode": "required", "when": {"mi_nonpublic": true}, "handling": "submit"},
 {"id": "services", "module": "adjustments", "label": "Check service eligibility and reporting separately", "basis": "Verify the selected exemption and service being sought before requesting additional information.", "owner": "officer", "mode": "local"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-MI' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Chicago','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "route", "module": "eligibility", "label": "Confirm the ordinary home school definition", "basis": "Review the family relationship limit, remuneration and scholarship exclusions under §167.012. Exclude FPE schools from this preview.", "owner": "family", "mode": "required"},
 {"id": "term", "module": "attendance", "label": "Offer 1,000 hours, including 600 core hours and 400 of those at the regular location", "basis": "Core subjects include reading, language arts, mathematics, social studies, science and related courses. Count the hours within one another. This rule applies before age 16.", "owner": "family", "mode": "required", "when": {"mo_under16": true}},
 {"id": "evidence", "module": "records", "label": "Keep the statutory records or equivalent credible evidence", "basis": "The ordinary set includes subject and activity records, work samples and evaluations of progress. Choose a permitted evidence route. Keep privately pending an appropriate request.", "owner": "family", "mode": "required", "when": {"mo_under16": true}, "handling": "private", "choices": ["Plan or diary, portfolio and progress records", "Equivalent written or credible evidence"]},
 {"id": "older", "module": "conditions", "label": "Extend §167.012 subsection 2 hours and records to age 16 or older", "basis": "Confirm continuing attendance duties separately. Subsection 3 removes the subsection 2 requirements only.", "owner": "authority", "mode": "prohibited", "when": {"mo_under16": false}},
 {"id": "release", "module": "correspondence", "label": "Process the written removal request promptly", "basis": "Under §167.042, the resident public school responds to written intent to pursue other educational options and a request to remove the child from its rolls.", "owner": "authority", "mode": "required", "when": {"mo_withdraw": true}}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-MO' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/New_York','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "subjects", "module": "curriculum", "label": "Provide instruction equivalent to that of similar learners", "basis": "Consider age, grade and attainment. The district may review credible concerns through the appropriate attendance process.", "owner": "family", "mode": "required"},
 {"id": "inform", "module": "records", "label": "Consider notifying the local board", "basis": "The department encourages communication outside the two specific notice situations.", "owner": "family", "mode": "optional", "when": {"nj_route": 1}},
 {"id": "denied", "module": "reporting", "label": "Verify the intended education arrangement", "basis": "When district enrolment was refused and no intent to appeal was provided, give the required statement of where the learner will receive instruction.", "owner": "family", "mode": "required", "when": {"nj_route": 2}, "handling": "submit"},
 {"id": "transfer", "module": "reporting", "label": "Complete the high school transfer form", "basis": "For withdrawal from an enrolled high school program, include the intended education arrangement.", "owner": "family", "mode": "required", "when": {"nj_route": 3}, "handling": "submit"},
 {"id": "approve", "module": "conditions", "label": "Require board approval of the home curriculum", "basis": "The local board has no routine curriculum approval role for education elsewhere than at school.", "owner": "authority", "mode": "prohibited"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-NJ' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Chicago','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "subjects", "module": "curriculum", "label": "Provide equivalent instruction in good faith", "basis": "Plan for academic progress and cover required subjects including literacy, mathematics, science, citizenship, the US Constitution, health, safety, physical education and conservation.", "owner": "family", "mode": "required"},
 {"id": "contact", "module": "records", "label": "Consider informing the local principal", "basis": "The department recommends communication. Check existing enrolment and withdrawal arrangements separately.", "owner": "family", "mode": "optional"},
 {"id": "schedule", "module": "records", "label": "Use a private attendance plan if helpful", "basis": "The department presents its example schedule as a recommendation. Do not calculate a shortfall against that example.", "owner": "family", "mode": "optional", "handling": "private"},
 {"id": "licence", "module": "conditions", "label": "Require a certified teacher for independent home instruction", "basis": "Review good faith and equivalence. Do not infer a licensing condition from planning guidance.", "owner": "authority", "mode": "prohibited"},
 {"id": "curriculum", "module": "conditions", "label": "Require a state-approved curriculum", "basis": "Parents can select materials for equivalent instruction.", "owner": "authority", "mode": "prohibited"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-OK' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Denver','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "notice", "module": "reporting", "label": "Give initial notice to the local school board", "basis": "Notify the board in the district of residence once for each school-age child. Confirm transfer arrangements and any separately funded program.", "owner": "family", "mode": "required", "when": {"ut_first": true}, "handling": "submit"},
 {"id": "receipt", "module": "correspondence", "label": "Issue a receipt within 30 days of receiving notice", "basis": "The district maintains the record. The receipt is a district responsibility.", "owner": "authority", "mode": "required", "window": {"anchor": "us_receipt", "start": 0, "end": 30}},
 {"id": "renew", "module": "conditions", "label": "Request a new notice each year", "basis": "Do not repeat the initial filing for the same child merely because the year changes.", "owner": "authority", "mode": "prohibited"},
 {"id": "logs", "module": "conditions", "label": "Require attendance or instruction logs from the family", "basis": "Do not import district record requirements into this independent pathway.", "owner": "authority", "mode": "prohibited"},
 {"id": "time", "module": "conditions", "label": "Require a district hours or days quota", "basis": "The family determines the schedule under this route.", "owner": "authority", "mode": "prohibited"},
 {"id": "affidavit", "module": "conditions", "label": "Require the former routine affidavit or criminal history attestation", "basis": "Use the updated board notice process and check school unenrolment separately.", "owner": "authority", "mode": "prohibited"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-UT' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.rule_packs
select j.code,1,j.name,'Compulsory age home education','America/Denver','2026-12-21','2028-12-31',l.title,l.url,$rules$[
 {"id": "access", "module": "records", "label": "Restrict access to authorised records", "basis": "MyLearna platform policy", "owner": "platform", "mode": "safeguard"},
 {"id": "subjects", "module": "curriculum", "label": "Provide a sequential basic academic curriculum", "basis": "The parent, guardian or designated person provides progressive instruction in reading, writing, mathematics, civics, history, literature and science.", "owner": "family", "mode": "required", "when": {"wy_esa": false}},
 {"id": "submission", "module": "conditions", "label": "Require annual submission of the home curriculum to the district", "basis": "This former filing ended on 1 July 2025. Instructional responsibilities continue.", "owner": "authority", "mode": "prohibited", "when": {"wy_esa": false}},
 {"id": "esa", "module": "eligibility", "label": "Check ESA participation and notice to the district", "basis": "Verify program participation and the district notice before applying the separate attendance provision. Do not use independent program assumptions for ESA cases.", "owner": "officer", "mode": "required", "when": {"wy_esa": true}},
 {"id": "samples", "module": "records", "label": "Keep a private sequence of learning examples", "basis": "This optional record may be useful for a later transfer. It is not a routine district filing.", "owner": "family", "mode": "optional", "when": {"wy_esa": false}, "handling": "private"}
]$rules$::jsonb
from authority_enrolment_private.jurisdictions j join authority_enrolment_private.legal_sources l on l.jurisdiction=j.code
where j.code='US-WY' and l.source_id=j.code||'-KB' and l.version=2;

insert into authority_enrolment_private.framework_sources
select jurisdiction,1,source_id,version from authority_enrolment_private.legal_sources
where jurisdiction in (select region from independent_refs) and
 ((source_id=jurisdiction||'-KB' and version=2) or (source_id=jurisdiction||'-ROUTE-KB' and version=1));
do $$begin
 if (select count(*) from authority_enrolment_private.preview_packs where profile in (select region from independent_refs))<>12
 then raise exception 'Missing independent profiles';end if;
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
    when 'US-AR/annual' then 'notices'
    when 'US-AR/late' then 'notices'
    when 'US-AR/move' then 'notices'
    when 'US-AR/approval' then 'review'
    when 'US-CO/initial' then 'notices'
    when 'US-CO/annual' then 'notices'
    when 'US-CO/term' then 'provision'
    when 'US-CO/records' then 'records'
    when 'US-CO/evaluation_3' then 'assessment'
    when 'US-CO/evaluation_5' then 'assessment'
    when 'US-CO/evaluation_7' then 'assessment'
    when 'US-CO/evaluation_9' then 'assessment'
    when 'US-CO/evaluation_11' then 'assessment'
    when 'US-DE/opening' then 'notices'
    when 'US-DE/attendance' then 'notices'
    when 'US-DE/enrolment' then 'notices'
    when 'US-GA/initial' then 'notices'
    when 'US-GA/renew' then 'notices'
    when 'US-GA/term' then 'provision'
    when 'US-GA/progress' then 'records'
    when 'US-GA/test' then 'assessment'
    when 'US-HI/notice' then 'notices'
    when 'US-HI/transition' then 'notices'
    when 'US-HI/progress' then 'notices'
    when 'US-HI/test_3' then 'assessment'
    when 'US-HI/test_5' then 'assessment'
    when 'US-HI/test_8' then 'assessment'
    when 'US-HI/test_10' then 'assessment'
    when 'US-HI/annual' then 'review'
    when 'US-KY/annual' then 'notices'
    when 'US-KY/register' then 'records'
    when 'US-KY/term' then 'provision'
    when 'US-LA/initial' then 'notices'
    when 'US-LA/renew' then 'notices'
    when 'US-LA/term' then 'provision'
    when 'US-LA/nonpublic' then 'notices'
    when 'US-MD/initial' then 'notices'
    when 'US-MD/verify' then 'notices'
    when 'US-MD/change' then 'notices'
    when 'US-MD/term' then 'provision'
    when 'US-MD/portfolio' then 'review'
    when 'US-MD/institution' then 'review'
    when 'US-NE/annual' then 'notices'
    when 'US-NE/late' then 'notices'
    when 'US-NE/eligibility' then 'entry'
    when 'US-NE/term' then 'provision'
    when 'US-ND/initial' then 'notices'
    when 'US-ND/move' then 'notices'
    when 'US-ND/annual' then 'notices'
    when 'US-ND/term' then 'provision'
    when 'US-ND/test_4' then 'assessment'
    when 'US-ND/test_6' then 'assessment'
    when 'US-ND/test_8' then 'assessment'
    when 'US-ND/test_10' then 'assessment'
    when 'US-ND/exception' then 'notices'
    when 'US-OH/start' then 'notices'
    when 'US-OH/move' then 'notices'
    when 'US-OH/withdraw' then 'notices'
    when 'US-OH/annual' then 'notices'
    when 'US-OH/ack' then 'coordination'
    when 'US-WI/annual' then 'notices'
    when 'US-WI/late' then 'notices'
    when 'US-WI/move' then 'notices'
    when 'US-WI/term' then 'provision'
    when 'US-AK/parent' then 'entry'
    when 'US-AK/district' then 'entry'
    when 'US-AK/samples' then 'records'
    when 'US-AK/other' then 'review'
    when 'US-AZ/affidavit' then 'notices'
    when 'US-AZ/identity' then 'notices'
    when 'US-AZ/subjects_1' then 'curriculum'
    when 'US-AZ/subjects_2' then 'curriculum'
    when 'US-AZ/renew' then 'notices'
    when 'US-AZ/end' then 'notices'
    when 'US-AZ/defer' then 'notices'
    when 'US-AZ/esa' then 'review'
    when 'US-AZ/esa_filing' then 'notices'
    when 'US-ID/subjects' then 'curriculum'
    when 'US-ID/register' then 'entry'
    when 'US-ID/text' then 'curriculum'
    when 'US-ID/plan' then 'planning'
    when 'US-IL/subjects' then 'curriculum'
    when 'US-IL/notice' then 'notices'
    when 'US-IL/permit' then 'entry'
    when 'US-IL/time' then 'provision'
    when 'US-IN/term' then 'provision'
    when 'US-IN/subjects' then 'curriculum'
    when 'US-IN/attendance' then 'records'
    when 'US-IN/request' then 'notices'
    when 'US-IN/transfer' then 'notices'
    when 'US-IN/high' then 'notices'
    when 'US-IN/registration' then 'entry'
    when 'US-IN/number' then 'entry'
    when 'US-IA/subjects' then 'curriculum'
    when 'US-IA/request' then 'notices'
    when 'US-IA/ipi_form' then 'notices'
    when 'US-IA/term_2' then 'provision'
    when 'US-IA/term_3' then 'provision'
    when 'US-IA/term_4' then 'provision'
    when 'US-IA/supervision' then 'planning'
    when 'US-IA/form_2' then 'notices'
    when 'US-IA/move_2' then 'notices'
    when 'US-IA/form_4' then 'notices'
    when 'US-IA/move_4' then 'notices'
    when 'US-IA/opt_out' then 'notices'
    when 'US-IA/evaluation' then 'assessment'
    when 'US-IA/results' then 'notices'
    when 'US-MI/subjects' then 'curriculum'
    when 'US-MI/report' then 'reports'
    when 'US-MI/nonpublic' then 'notices'
    when 'US-MI/services' then 'review'
    when 'US-MO/route' then 'entry'
    when 'US-MO/term' then 'provision'
    when 'US-MO/evidence' then 'records'
    when 'US-MO/older' then 'provision'
    when 'US-MO/release' then 'withdrawal'
    when 'US-NJ/subjects' then 'curriculum'
    when 'US-NJ/inform' then 'notices'
    when 'US-NJ/denied' then 'notices'
    when 'US-NJ/transfer' then 'notices'
    when 'US-NJ/approve' then 'curriculum'
    when 'US-OK/subjects' then 'curriculum'
    when 'US-OK/contact' then 'notices'
    when 'US-OK/schedule' then 'planning'
    when 'US-OK/licence' then 'entry'
    when 'US-OK/curriculum' then 'curriculum'
    when 'US-UT/notice' then 'notices'
    when 'US-UT/receipt' then 'coordination'
    when 'US-UT/renew' then 'notices'
    when 'US-UT/logs' then 'records'
    when 'US-UT/time' then 'provision'
    when 'US-UT/affidavit' then 'entry'
    when 'US-WY/subjects' then 'curriculum'
    when 'US-WY/submission' then 'curriculum'
    when 'US-WY/esa' then 'review'
    when 'US-WY/samples' then 'records'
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
  or scenario-array['facts','expiry','fullYear','profiles','registration','departure','school_year','change_date','request','us_year','us_start','us_residence','us_receipt','us_exit','us_term','us_approval']<>'{}'::jsonb
  or not authority_enrolment_private.valid_rule_facts(facts)
  or facts-array['grade','sc_route','az_route','ia_route','nj_route','continuing','selected','special_school','approved_exemption','nsw_prior','wa_leaver','wa_new_year','nt_request','nt_change','nt_senior','fl_notice','fl_end','nc_request','va_scope','va_probation','wa_transfer','wa_progress','or_standard','or_activity','or_request','mn_scope','mn_low','nh_trigger','wv_notice','wv_low','wv_repeat','us_move','ar_late','hi_change','la_bese','md_local','md_change','ne_late','nd_exception','oh_withdraw','wi_late','ga_test','ak_independent','in_transfer','in_high','in_request','ia_request','ia_midyear','mi_nonpublic','mo_under16','mo_withdraw','ut_first','wy_esa','ma_evaluation','ri_home_test','ri_online','pa_idea','ny_deficiency','ny_probation','attendance_order','sc_withdrawal','welsh_placement','welsh_roll','welsh_aln','ni_on_roll','ni_statement','act_request']<>'{}'::jsonb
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
    where (p.profile='US-LA' and k='us_year') or exists(select from jsonb_array_elements(p.rules) r where r#>>'{window,anchor}'=k);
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
 elsif pack.profile='US-AK' then question:='ak_independent';choices:='[true,false]';
 elsif pack.profile='US-AZ' then question:='az_route';choices:='[1, 2, 3, 4, 5]';
 elsif pack.profile='US-IN' then question:='in_transfer';choices:='[true,false]';
 elsif pack.profile='US-IA' then question:='ia_route';choices:='[1, 2, 3, 4]';
 elsif pack.profile='US-MI' then question:='mi_nonpublic';choices:='[true,false]';
 elsif pack.profile='US-MO' then question:='mo_under16';choices:='[true,false]';
 elsif pack.profile='US-NJ' then question:='nj_route';choices:='[1, 2, 3]';
 elsif pack.profile='US-UT' then question:='ut_first';choices:='[true,false]';
 elsif pack.profile='US-WY' then question:='wy_esa';choices:='[true,false]';
 elsif pack.profile='US-SC' then question:='sc_route';choices:='[1,2,3]';
 elsif pack.profile='US-AR' then question:='us_move';choices:='[true,false]';
 elsif pack.profile='US-DE' then question:='continuing';choices:='[true,false]';
 elsif pack.profile='US-GA' then question:='continuing';choices:='[true,false]';
 elsif pack.profile='US-LA' then question:='la_bese';choices:='[true,false]';
 elsif pack.profile='US-MD' then question:='md_local';choices:='[true,false]';
 elsif pack.profile='US-NE' then question:='ne_late';choices:='[true,false]';
 elsif pack.profile='US-OH' then question:='continuing';choices:='[true,false]';
 elsif pack.profile='US-WI' then question:='wi_late';choices:='[true,false]';
 elsif pack.profile in ('US-NY','US-PA','US-OR','US-CO','US-HI','US-ND') then question:='grade';choices:='[1,2,3,4,5,6,7,8,9,10,11,12]';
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
   and not (coalesce(question in ('ia_route','az_route','nj_route'),false) and choice='null'::jsonb and coalesce((r->'when') ? question,false))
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
