-- 4.8O. International preview assurance. Preserve historical citations and snapshots.
-- Additional official sources are tracked separately. A successful alternate never clears the original.
insert into authority_enrolment_private.legal_sources
 (jurisdiction,source_id,version,title,kind,scope_note,status,url,researched_on,review_due)
select region,region||'-ASSURANCE-KB',1,title,kind,note,'reference',url,date '2026-12-21',date '2027-03-21' from (values
 ('AU-TAS','OER new home education registration guide','guidance','Check the individual home education program against registration standards.','https://oer.tas.gov.au/wp-content/uploads/2025/07/VD4228-Office-of-the-Education-Registrar_NEW-Registration_FINAL.pdf'),
 ('AU-QLD','Queensland home education registration','guidance','Check entry and supporting documentation separately from reports.','https://education.qld.gov.au/schools-educators/other-education/home-education/registration'),
 ('US-HI','Hawaii DOE home schooling FAQ alternate publication','guidance','Compare February 2026 publication and filing guidance.','https://hawaiipublicschools.org/wp-content/uploads/FAQ-DOE-02-2026.pdf'),
 ('US-WV','West Virginia Code §18-8-1 PDF','legislation','Check the current notice and assessment provisions.','https://code.wvlegislature.gov/pdf/18-8-1/')) t(region,title,kind,note,url);
insert into authority_enrolment_private.framework_sources
 select jurisdiction,1,source_id,version from authority_enrolment_private.legal_sources where source_id like '%-ASSURANCE-KB';

-- Scope questions for the first review cycle. They are review prompts, never statutory decisions.
create function authority_enrolment_private.review_focus() returns table(region text,focus text)
language sql immutable set search_path='' as $$
 values
 ('AU-ACT','Reconcile the annual progress report with renewal timing and records available on request.'),
 ('AU-NSW','Check initial registration, continued school attendance and renewal lead times separately.'),
 ('AU-NT','Check annual approval, changes of details and the senior secondary pathway.'),
 ('AU-QLD','Initial registration and its supporting material are missing from the report-focused preview.'),
 ('AU-SA','Confirm school enrolment and exemption status before applying a renewal interval.'),
 ('AU-TAS','The renewal window alone omits initial registration, individual programs and monitoring.'),
 ('AU-VIC','The selected review and area exemption do not cover initial registration or the full learning plan.'),
 ('AU-WA','Separate first registration, leaving school, change of year and moderator evaluation.'),
 ('GB-ENG','Verify current commencement orders, roll removal exceptions and attendance orders.'),
 ('GB-NIR','Distinguish the school letter from the authority form and check statement-specific duties.'),
 ('GB-SCT','Check prior consent exceptions and whether proposed contact is voluntary.'),
 ('GB-WLS','Separate present duties from reform proposals and verify additional learning needs arrangements.'),
 ('US-AK','Check the independent exception against district correspondence and private school enrolment.'),
 ('US-AL','Confirm which reporting duties fall on the tutor, principal teacher or church school.'),
 ('US-AR','Verify withdrawal, transfer and waiting period exceptions against the annual notice.'),
 ('US-AZ','Check age evidence alternatives, resumption and the separate scholarship agreement.'),
 ('US-CA','Check operator status and late openings before calculating the affidavit period.'),
 ('US-CO','Verify instructor eligibility, subject coverage and assessment alternatives for each grade.'),
 ('US-CT','Check July 2027 withdrawal and July 2028 intent triggers separately. Verify updated forms and exceptions.'),
 ('US-DC','Check business days, waiver decisions, cessation and the scope of written review requests.'),
 ('US-DE','Verify which nonpublic school operator handles opening, enrolment and attendance reporting.'),
 ('US-FL','Check portfolio retention, annual evaluation alternatives and termination timing.'),
 ('US-GA','Confirm declaration timing, subject coverage and progress record retention.'),
 ('US-HI','Reconcile the two FAQ links and distinguish transition notices from annual progress reports.'),
 ('US-IA','Check the four private instruction routes and dual enrolment before assigning evaluations.'),
 ('US-ID','Verify the applicable instructional period and avoid importing public virtual enrolment.'),
 ('US-IL','Confirm subject equivalence and distinguish voluntary regional notification from withdrawal.'),
 ('US-IN','Check transfer credit, high school withdrawal and who can request attendance records.'),
 ('US-KS','Check registration updates and grade-specific time equivalence rather than a fixed universal quota.'),
 ('US-KY','Verify the notice recipient, attendance register, instructional time and required subjects.'),
 ('US-LA','Separate BESE approval and renewal evidence from nonpublic school reporting.'),
 ('US-MA','Check local approval conditions, alternatives to testing and limits on home visits.'),
 ('US-MD','Verify portfolio review frequency and supervision alternatives before importing district procedures.'),
 ('US-ME','Check initial and continuing notice recipients and permitted annual assessments.'),
 ('US-MI','Check combined exemptions and the effect of service requests on reporting.'),
 ('US-MN','Confirm instructor qualifications, grade and accreditation exceptions, testing and follow-up.'),
 ('US-MO','Check age cutoffs, school definition and nested core and location hours.'),
 ('US-MS','Confirm the current August filing deadline and an in-year transfer with the attendance officer.'),
 ('US-MT','Check grade bands, proficiency exceptions and county access to attendance records.'),
 ('US-NC','Verify instructor qualifications, testing, record custody and closure notice.'),
 ('US-ND','Verify supervision, qualification and assessment exceptions as well as relocation timing.'),
 ('US-NE','Verify age, subjects and hours before applying annual or late filing procedures.'),
 ('US-NH','Check repeal commencement and declaration triggers for public program participation.'),
 ('US-NJ','Verify equivalent provision and the two specific enrolment and withdrawal situations.'),
 ('US-NM','Check the first-year clock, renewal date and custody of waiver or health records.'),
 ('US-NV','Check overlapping withdrawal, residency and address events and the prior-notice requirement.'),
 ('US-NY','Verify grade-specific assessment alternatives, accelerated starts and probation rules.'),
 ('US-OH','Check subject coverage as well as district notice and acknowledgement.'),
 ('US-OK','Separate departmental recommendations from compulsory duties and check equivalence.'),
 ('US-OR','Verify testing grace periods, sport participation and alternative assessment for disability.'),
 ('US-PA','Check evaluator qualifications, special education approval and portfolio deadlines.'),
 ('US-RI','Review local approval and appeal procedures, assessment choices and attendance equivalence.'),
 ('US-SC','Verify each association route separately from district approval and testing.'),
 ('US-SD','Check transition filings, instruction requirements and proof of notification.'),
 ('US-TN','Distinguish independent testing grades from school-managed reporting and verify proctor eligibility.'),
 ('US-TX','The approval prohibition and planning option omit curriculum duties, including good citizenship.'),
 ('US-UT','Confirm the initial notice and district receipt rules after transfers.'),
 ('US-VA','Check instructor eligibility, annual evidence options, age exceptions and remediation.'),
 ('US-VT','Verify disability evidence, signatures and the distinction between retaining and submitting assessments.'),
 ('US-WA','Check annual declaration, instructor qualification, hours, assessment and transfer records.'),
 ('US-WI','Reconcile PI-1206 filing dates, school-year criteria, instructional hours and changes of district.'),
 ('US-WV','Reconcile legislative formats and check retained assessments versus submitted grade reports.'),
 ('US-WY','Verify curriculum requirements after the filing repeal and distinguish scholarship participation.')
$$;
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
    when 'US-AL/private' then 'entry'
    when 'US-AL/church' then 'notices'
    when 'US-AL/church_report' then 'reports'
    when 'US-AL/tutor' then 'entry'
    when 'US-AL/term' then 'provision'
    when 'US-AL/report_1' then 'reports'
    when 'US-AL/report_3' then 'reports'
    when 'US-CA/annual' then 'notices'
    when 'US-CA/initial' then 'notices'
    when 'US-CA/course_1' then 'curriculum'
    when 'US-CA/records_1' then 'records'
    when 'US-CA/course_2' then 'curriculum'
    when 'US-CA/records_2' then 'records'
    when 'US-CA/program' then 'entry'
    when 'US-CA/public' then 'review'
    when 'US-CA/tutor' then 'entry'
    when 'US-CA/public_filing' then 'entry'
    when 'US-CT/subjects' then 'curriculum'
    when 'US-CT/contact' then 'notices'
    when 'US-CT/portfolio' then 'records'
    when 'US-CT/withdraw' then 'notices'
    when 'US-CT/clearance' then 'review'
    when 'US-CT/intent' then 'notices'
    when 'US-KS/school' then 'notices'
    when 'US-KS/annual' then 'notices'
    when 'US-KS/term' then 'provision'
    when 'US-KS/teacher' then 'entry'
    when 'US-KS/copy' then 'records'
    when 'US-MS/annual' then 'notices'
    when 'US-MS/transfer' then 'notices'
    when 'US-MS/copy' then 'records'
    when 'US-MS/program' then 'planning'
    when 'US-MT/county' then 'notices'
    when 'US-MT/attendance' then 'records'
    when 'US-MT/inspection' then 'records'
    when 'US-MT/term' then 'provision'
    when 'US-MT/subjects' then 'curriculum'
    when 'US-MT/health' then 'records'
    when 'US-NV/notice_1' then 'notices'
    when 'US-NV/notice_2' then 'notices'
    when 'US-NV/notice_3' then 'notices'
    when 'US-NV/notice_4' then 'notices'
    when 'US-NV/subjects' then 'curriculum'
    when 'US-NV/renew' then 'notices'
    when 'US-NV/receipt' then 'coordination'
    when 'US-NM/initial' then 'notices'
    when 'US-NM/annual' then 'notices'
    when 'US-NM/teacher' then 'entry'
    when 'US-NM/health' then 'records'
    when 'US-NM/subjects' then 'curriculum'
    when 'US-NM/portfolio' then 'records'
    when 'US-SD/initial' then 'notices'
    when 'US-SD/renew' then 'notices'
    when 'US-SD/transition' then 'notices'
    when 'US-SD/subjects' then 'curriculum'
    when 'US-SD/receipt' then 'coordination'
    when 'US-TN/intent' then 'notices'
    when 'US-TN/term' then 'provision'
    when 'US-TN/attendance' then 'notices'
    when 'US-TN/test_5' then 'assessment'
    when 'US-TN/test_7' then 'assessment'
    when 'US-TN/test_9' then 'assessment'
    when 'US-TN/umbrella' then 'entry'
    when 'US-TN/duplicate' then 'reports'
    when 'US-TN/online' then 'review'
    when 'US-VT/initial' then 'notices'
    when 'US-VT/renew' then 'notices'
    when 'US-VT/withdraw' then 'notices'
    when 'US-VT/evidence' then 'notices'
    when 'US-VT/time_1' then 'provision'
    when 'US-VT/assessment_1' then 'assessment'
    when 'US-VT/time_2' then 'provision'
    when 'US-VT/assessment_2' then 'assessment'
    when 'US-VT/upload' then 'reports'
    when 'US-VT/receipt' then 'coordination'
    when 'US-DC/start' then 'notices'
    when 'US-DC/annual' then 'notices'
    when 'US-DC/stop' then 'notices'
    when 'US-DC/teacher_1' then 'entry'
    when 'US-DC/program_1' then 'curriculum'
    when 'US-DC/teacher_2' then 'entry'
    when 'US-DC/program_2' then 'curriculum'
    when 'US-DC/portfolio' then 'records'
    when 'US-DC/review' then 'records'
    when 'US-DC/upload' then 'records'
    else 'unclassified' end end as topic
 ), detail as (
  select topic,case when topic='reports' then case region||'/'||(r->>'id') when 'US-NY/quarterly' then 4 when 'AU-QLD/progress' then 1 when 'AU-ACT/progress' then 1 end
    when topic='hours' and region='US-NY' then case when (r#>>'{when,grade}')::int<=6 then 900 else 990 end end as amount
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
 if jsonb_typeof(scenario) is distinct from 'object' or octet_length(scenario::text)>8192
  or scenario-array['facts','expiry','fullYear','profiles','registration','departure','school_year','change_date','request','us_year','us_start','us_residence','us_receipt','us_exit','us_term','us_approval']<>'{}'::jsonb
  or not authority_enrolment_private.valid_rule_facts(facts)
  or facts-array['grade','al_route','ca_route','nv_route','sd_route','tn_route','vt_route','dc_route','sc_route','az_route','ia_route','nj_route','continuing','selected','special_school','approved_exemption','nsw_prior','wa_leaver','wa_new_year','nt_request','nt_change','nt_senior','fl_notice','fl_end','nc_request','va_scope','va_probation','wa_transfer','wa_progress','or_standard','or_activity','or_request','mn_scope','mn_low','nh_trigger','wv_notice','wv_low','wv_repeat','us_move','ar_late','hi_change','la_bese','md_local','md_change','ne_late','nd_exception','oh_withdraw','wi_late','ga_test','ak_independent','in_transfer','in_high','in_request','ia_request','ia_midyear','mi_nonpublic','mo_under16','mo_withdraw','ut_first','wy_esa','ct_withdraw','ct_covered','ks_new','ms_late','mt_request','nm_first','vt_evidence','dc_review','ma_evaluation','ri_home_test','ri_online','pa_idea','ny_deficiency','ny_probation','attendance_order','sc_withdrawal','welsh_placement','welsh_roll','welsh_aln','ni_on_roll','ni_statement','act_request']<>'{}'::jsonb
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
  'originId',a->>'id','destinationId',b->>'id','originLabel',a->>'label','destinationLabel',b->>'label','kind',case b->>'mode'
   when 'prohibited' then 'blocked transfer' else 'family choice' end) order by a->>'profile',b->>'profile'),'[]')
 into alerts from jsonb_array_elements(matrix) a cross join jsonb_array_elements(matrix) b
 where a->>'topic'=b->>'topic' and a->>'profile'<>b->>'profile' and a->>'mode'='required'
  and a->>'status' in ('required','in_window','upcoming') and a->>'owner'='family' and b->>'status' in ('blocked','optional') and b->>'mode' in ('prohibited','optional');
 select jsonb_agg(jsonb_build_object('code',k->>'jurisdiction','name',k->>'name','topic',k->>'topic',
   'summary',k->>'summary','url',k->>'url','confidence',k->>'confidence','health',k->>'health') order by k->>'name')
 into regions from jsonb_array_elements(authority_enrolment_private.coverage(org)) k;
 return jsonb_build_object('preview',true,'enforceable',false,'profiles',profiles,'regions',regions,
 'local',local_config,'rows',matrix,'alerts',alerts,'benchmarks',case when local_config#>>'{settings,staff.skip_benchmark}'='true'
 then '[]'::jsonb else bench end);
end $$;

create table authority_enrolment_private.regulatory_reviews(
 authority_id uuid not null references authority_enrolment_private.organisations,
 region text not null references authority_enrolment_private.jurisdictions,
 seq int not null, reviewer uuid not null, recorded timestamptz not null default clock_timestamp(),
 decision text not null check(decision in ('gap','review','confirm')),
 note text not null check(length(note) between 24 and 1200),
 evidence jsonb not null, stamp text not null, primary key(authority_id,region,seq)
);
alter table authority_enrolment_private.regulatory_reviews enable row level security;
revoke all on authority_enrolment_private.regulatory_reviews from public,anon,authenticated,service_role;
create trigger regulatory_ledger before update or delete or truncate on authority_enrolment_private.regulatory_reviews
 for each statement execute function authority_enrolment_private.reject_evidence_change();

-- All linked editions, including secondary and watch-only material. A later unchanged
-- fetch cannot resolve an untriaged change. A failed fetch retains the last baseline.
create function authority_enrolment_private.regulatory_register(org uuid) returns jsonb
language sql stable set search_path='' as $$
 with library as materialized (
  select b,b->>'jurisdiction' region from jsonb_array_elements(authority_enrolment_private.coverage(org)) b
 ), packs as materialized (
  select l.*,q.focus,p.revision,p.rules,p.zone,p.valid_from,p.valid_until,
    (now() at time zone coalesce(p.zone,'UTC'))::date day_at,
    authority_enrolment_private.config_options(p.rules) opts,
    authority_enrolment_private.config_baseline(org,l.region,p.revision) config
  from library l left join authority_enrolment_private.review_focus() q using(region)
  left join authority_enrolment_private.preview_packs p on p.profile=l.region and p.revision=1
 ), sources as (
 select p.region, s->>'source_id' id, (s->>'version')::int version,s->>'title' title,s->>'url' url,
 s->>'status' role,s->>'review_state' state,s->>'effective_from' starts,s->>'effective_to' ends,
 s->>'review_due' due, h.observed,h.detail,h.outcome, base.run_id anchor,
 case when h.observed is null then 'Pending' when h.outcome='failed' then 'Failed'
   when h.observed<now()-interval '30 hours' then 'Stale' else 'Current' end health,
 exists(select from authority_enrolment_private.watch_log w
   where w.jurisdiction=p.region and w.source_id=s->>'source_id' and w.version=(s->>'version')::int and w.outcome='changed'
   and not exists(select from authority_enrolment_private.watch_reviews v where v.authority_id=org and v.run_id=w.run_id
    and v.jurisdiction=w.jurisdiction and v.source_id=w.source_id and v.version=w.version)) changed
 from packs p cross join lateral jsonb_array_elements(authority_enrolment_private.source_context(org,p.region,p.revision,p.day_at)) s
 left join lateral (select * from authority_enrolment_private.watch_log
   where jurisdiction=p.region and source_id=s->>'source_id' and version=(s->>'version')::int order by run_id desc limit 1) h on true
 left join lateral (select run_id from authority_enrolment_private.watch_log
   where jurisdiction=p.region and source_id=s->>'source_id' and version=(s->>'version')::int and outcome in ('changed','baseline')
   order by run_id desc limit 1) base on true
 ), summary as (
 select region,jsonb_agg(to_jsonb(s)-'region' order by id) refs,
 jsonb_agg(jsonb_build_array(id,version,anchor,state,changed,health) order by id) versions,
 count(*) filter(where health<>'Current') failures,
 count(*) filter(where role='reference' and starts is null) undated,
 bool_or(changed or state in ('expired','retired','due','flagged','amended','future') or due::date<=current_date) stale,
 count(*) filter(where role='reference') cited
 from sources s group by region
 ), stats as (
 select p.region,count(*) total,count(*) filter(where r->>'mode'='local') discretionary,
 count(*) filter(where r ? 'when') conditional,count(*) filter(where r ? 'choices') alternatives,
 count(*) filter(where r->>'mode'='safeguard') protections,
 count(*) filter(where authority_enrolment_private.baseline_rule(p.region,r,false)->>'topic'='unclassified') unmapped,
 count(*) filter(where (p.opts ? (r->>'id')) is distinct from (r->>'mode'='local')
   or (r->>'mode'='local' and r->>'owner' not in ('officer','registrar','authority'))
   or (r->>'mode'<>'local' and (p.config->'settings') ? (r->>'id'))) violations
 from packs p cross join lateral jsonb_array_elements(p.rules) r group by p.region
 ), checks as (
 select p.*,s.refs,s.failures,s.undated,t.total,t.conditional,t.discretionary,t.alternatives,t.unmapped,t.violations,
 array_remove(array[
 case when p.focus is null or p.rules is null or coalesce(t.protections,0)=0 or coalesce(s.cited,0)=0
    or p.day_at not between p.valid_from and p.valid_until then 'Missing or inactive framework' end,
 case when t.violations>0 or t.unmapped>0 then 'Rule classification or permissions' end,
 case when p.region in ('AU-TAS','AU-QLD','AU-VIC','US-TX') then 'Incomplete rule coverage' end,
 case when s.stale then 'Source change or date review' end,
 case when p.b->>'confidence' in ('Question raised','Review due','Recheck edit') or (p.b->>'revisit')::date<=current_date then 'Research review due' end,
 case when p.region='US-CT' and p.day_at>=date '2027-07-01' then 'Verify Connecticut transition' end
 ],null) holds,
 encode(sha256(convert_to(jsonb_build_array(p.region,p.revision,p.rules,p.focus,p.config,
 p.b->'edition',p.b->'seq',p.b->'confidence',s.versions,
 (select max(seq) from authority_enrolment_private.change_events where authority_id=org and profile=p.region),
 case when p.region='US-CT' then array[p.day_at>=date '2027-07-01',p.day_at>=date '2028-07-01'] end)::text,'UTF8')),'hex') stamp
 from packs p left join summary s using(region) left join stats t using(region)
 ), audited as (
 select c.*,a.seq,a.decision,a.note,a.recorded,a.reviewer,
 coalesce(a.stamp=c.stamp and coalesce((a.evidence->>'first_at')::timestamptz,a.recorded)>now()-case when c.failures>0 then interval '30 days' else interval '90 days' end,false) fresh,
 case when a.decision='confirm' then a.evidence->'prior' end prior
 from checks c left join lateral (select * from authority_enrolment_private.regulatory_reviews
 where authority_id=org and region=c.region order by seq desc limit 1) a on true
 )
 select coalesce(jsonb_agg(b||jsonb_build_object('audit',jsonb_build_object(
 'milestones',case when region='US-CT' then jsonb_build_array(
  jsonb_build_object('date','2027-07-01','label','PA 26-37 §1 · Public school withdrawal','active',day_at>=date '2027-07-01'),
  jsonb_build_object('date','2028-07-01','label','PA 26-37 §1 · Covered annual intent forms','active',day_at>=date '2028-07-01'))
  when b->>'commencement' is not null then jsonb_build_array(jsonb_build_object('date',b->>'commencement',
   'label','Research edition transition','active',day_at>=(b->>'commencement')::date)) else '[]'::jsonb end,
 'enforceable',false,'focus',focus,'revision',revision,'refs',coalesce(refs,'[]'),'failures',coalesce(failures,0),
 'undated',undated,'total',total,'local',discretionary,'conditional',conditional,'alternatives',alternatives,
 'unmapped',unmapped,'violations',violations,'holds',holds,'stamp',stamp,'seq',coalesce(seq,0),'decision',decision,
 'note',note,'prior',prior,'recorded',recorded,'fresh',fresh,'own',coalesce(reviewer=auth.uid(),false),
 'stage',case when cardinality(holds)>0 or decision='gap' then 'Investigate'
  when not fresh and seq is not null then 'Recheck'
  when decision='review' then 'Second review'
  when decision='confirm' then 'Peer reviewed'
  when failures>0 then 'Manual review' else 'Review due' end
 )) order by b->>'country',b->>'name'),'[]') from audited
$$;

create function authority_enrolment_private.record_regulatory(org uuid,actor uuid,data jsonb)
returns void language plpgsql set search_path='' as $$
declare region_id text:=data->>'region'; a jsonb; d text:=data->>'decision'; note_text text:=btrim(data->>'note'); n int;
begin
 if jsonb_typeof(data) is distinct from 'object' or actor is null or d is null or d not in ('review','confirm','gap')
 or data-array['region','decision','note','stamp','seq','checks']<>'{}'
 or jsonb_typeof(data->'note') is distinct from 'string' or length(btrim(regexp_replace(note_text,'[[:space:]]+',' ','g'))) not between 24 and 1200
 or length(note_text)>1200 then raise invalid_parameter_value;end if;
 perform pg_advisory_xact_lock(hashtextextended('knowledge:'||org::text,0));
 select x->'audit' into a from jsonb_array_elements(authority_enrolment_private.regulatory_register(org)) x
 where x->>'jurisdiction'=region_id;
 if not found or a->'stamp' is distinct from data->'stamp' or a->'seq' is distinct from data->'seq'
 then raise exception using errcode='PT409',message='The assurance record changed. Refresh.';end if;
 n:=(a->>'seq')::int;
 if d<>'gap' and (a->'holds'<>'[]' or data->'checks' is distinct from
 '{"sources":true,"dates":true,"scope":true,"exceptions":true,"controls":true}'::jsonb)
 then raise insufficient_privilege;end if;
 if d='confirm' and (a->>'stage'<>'Second review' or exists(select from authority_enrolment_private.regulatory_reviews
  where authority_id=org and region=region_id and seq=n and reviewer=actor)) then raise insufficient_privilege;end if;
 if d='review' and a->>'stage'='Second review' then raise insufficient_privilege;end if;
 insert into authority_enrolment_private.regulatory_reviews(authority_id,region,seq,reviewer,decision,note,evidence,stamp)
 values(org,region_id,n+1,actor,d,note_text,jsonb_build_object('checks',case when d<>'gap' then data->'checks' end,
  'refs',a->'refs','first_at',case when d='confirm' then a->'recorded' end,'revision',a->'revision','milestones',a->'milestones','holds',a->'holds','prior',case when d='confirm' then a->'note' end),a->>'stamp');
end $$;
revoke all on function authority_enrolment_private.review_focus(),authority_enrolment_private.regulatory_register(uuid),
 authority_enrolment_private.record_regulatory(uuid,uuid,jsonb) from public,anon,authenticated,service_role;
create or replace function public.authority_knowledge(p_authority_id uuid,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare org uuid:=p_authority_id; entry jsonb; decision text:=p_data->>'finding'; reason_text text:=trim(p_data->>'reason');
begin
 perform authority_enrolment_private.require_admin(org);
 if not exists(select from authority_enrolment_private.staff where authority_id=org and user_id=auth.uid() and active and is_registrar)
 then raise insufficient_privilege;end if;
 if p_data ? 'audit' then
  if p_data-'audit'<>'{}' then raise invalid_parameter_value;end if;
  perform authority_enrolment_private.record_regulatory(org,auth.uid(),p_data->'audit');
 elsif decision is not null then
  if decision not in ('question','checked','manual') or coalesce(length(reason_text),0) not between 8 and 800 then raise invalid_parameter_value;end if;
  perform pg_advisory_xact_lock(hashtextextended('knowledge:'||org::text,0));
  select v into entry from jsonb_array_elements(authority_enrolment_private.coverage(org)) v
   where v->>'jurisdiction'=p_data->>'jurisdiction';
  if not found or entry->'seq' is distinct from p_data->'seq' or entry->'edition' is distinct from p_data->'edition'
   or entry->'baseline' is distinct from p_data->'baseline'
   or (decision='manual' and (entry->>'health' in ('Replaced','Current') or length(reason_text)<24 or current_date>=(entry->>'revisit')::date))
   or (decision='checked' and (entry->>'health'<>'Current' or current_date>=(entry->>'revisit')::date))
  then raise exception using errcode='PT409',message='Refresh the source and review status';end if;
  insert into authority_enrolment_private.knowledge_reviews values(org,entry->>'jurisdiction',(entry->>'edition')::int,
   (entry->>'seq')::int+1,auth.uid(),default,decision,reason_text,(entry->>'baseline')::bigint);
 end if;
 return authority_enrolment_private.regulatory_register(org);
end $$;
revoke all on function public.authority_knowledge(uuid,jsonb) from public,anon,service_role;
grant execute on function public.authority_knowledge(uuid,jsonb) to authenticated;
