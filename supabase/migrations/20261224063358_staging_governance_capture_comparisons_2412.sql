-- Private staging analysis only. No reviews, alert dismissals or baseline changes.
create view authority_enrolment_private.capture_comparisons_2412 with (security_invoker=true) as
with cases(id,v,first_run,middle_run,last_run,original,transient,explanation) as (values
('AU-TAS-P1-STANDARDS-KB',1,60,116,123,'81cf76b69b7a0b2acda4f3e607f9c95c2d6e35e9a92f82046cecd6284d14ba90','dad566f728034e5ec822f3620d63d3327069b2f2af25a36c7332a28c62dcd438','Two historical Schedule II annotations appeared and disappeared. Check provenance.'),
('US-VA-KB',2,138,144,150,'227bea3b880715d7c44c3f91b724b45b546b8faa5dd98481f165e813e0e84c88','29d75cb28a9f14f922d9d65142d60f0ea97b28952b29b074b59f9746429ea675','Conflicting title only. The captured body matched. Check page identity.')),
verified as (
 select c.* from cases c
 join authority_enrolment_private.watch_log a on (a.source_id,a.version,a.run_id)=(c.id,c.v,c.first_run)
 join authority_enrolment_private.watch_log b on (b.source_id,b.version,b.run_id)=(c.id,c.v,c.middle_run)
 join authority_enrolment_private.watch_log z on (z.source_id,z.version,z.run_id)=(c.id,c.v,c.last_run)
 where a.sample=z.sample and a.fingerprint=c.original and z.fingerprint=c.original and b.fingerprint=c.transient
 and encode(sha256(convert_to(a.sample,'UTF8')),'hex')=c.original
 and encode(sha256(convert_to(b.sample,'UTF8')),'hex')=c.transient
 and case when c.id='US-VA-KB' then position(' Session Information' in a.sample)>0
 and substr(a.sample,position(' Session Information' in a.sample))=substr(b.sample,position(' Session Information' in b.sample))
 else replace(b.sample,'[Schedule II Amended by No. 1 of 2001, s. 16, Applied:12 Apr 2001] [Schedule II Amended by No. 9 of 2003, Sched. 1, Applied:16 Apr 2003] ','')=a.sample end)
select d.*, v.explanation, d.needs_content_comparison and v.id is null as comparison_pending
from authority_enrolment_private.source_change_evidence_2412 d
left join verified v on d.source_id=v.id and d.version=v.v and
 ((d.previous_run,d.run_id)=(v.first_run,v.middle_run) or (d.previous_run,d.run_id)=(v.middle_run,v.last_run));

create view authority_enrolment_private.reference_followup_2412 with (security_invoker=true) as
with notes(id,original_run,task,additional_url) as (values
('AU-ACT-KB',245,'Restore automated access and compare the certificate start date.',null),
('AU-NT-KB',247,'Do not repeat the 2026 date automatically. Check the next intake publication.','https://nt.gov.au/learning/primary-and-secondary-students/home-education'),
('AU-NT-PROGRAM-KB',248,'Keep later change notices on a separate trigger. Recover the full page.',null),
('AU-QLD-ASSURANCE-KB',249,'Check linked forms and preserve the reset condition.','https://www.legislation.qld.gov.au/view/whole/pdf/inforce/2026-10-09/act-2006-039#page=137'),
('AU-SA-KB',246,'Retain individual exemption and attendance checks. Retry primary access.',null),
('AU-SA-PLAN-KB',247,'Refresh the print view and links before accepting a baseline.',null),
('AU-TAS-ASSURANCE-KB',248,'Check the publisher''s current guide before replacing the PDF. Keep renewal guidance separate.',null),
('GB-NIR-KB',246,'Keep the school and family tasks distinct. Restore primary access.',null),
('US-CA-KB',247,'Keep tutor and public routes separate. Check current links.','https://www.cde.ca.gov/Sp/ps/affidavit.asp'),
('US-CA-ROUTE-KB',248,'Retain the October cutoff. Verify July establishment instructions before approval.',null),
('US-CT-ROUTE-KB',246,'Review the baseline, coverage, midyear changes and actual forms before activation.',null),
('US-DE-KB',245,'Retain September 30. Use the code for timing and the department for process. Flag future conflicts.','https://delcode.delaware.gov/title14/c027/sc01/index.html'),
('US-HI-FILING-KB',249,'Keep nomination pending. Verify edition and scope before switching.','https://hawaiipublicschools.org/wp-content/uploads/TipsResponsibilitiesHomeschoolingParent-02-2026.pdf'),
('US-MS-KB',248,'Retain August 15 and separately assess midyear transfers. Repair the failed fetch.',null),
('US-NY-9',244,'Reconcile the failed primary fetch and differing secondary result. Verify currency before relying on deadlines.','https://www.law.cornell.edu/regulations/new-york/8-NYCRR-100.10'),
('US-NY-QA-KB',247,'Preserve prior-year history. Reconcile secondary differences and check the current regulation.','https://www.nysed.gov/nonpublic-schools/home-instruction'),
('US-TN-KB',249,'Compare with the canonical edition. Do not silently replace the failed FAQ.','https://comptroller.aem.extglb.tn.gov/content/dam/tn/education/nonpublic/Home_School_FAQ.pdf'),
('US-TN-ROUTE-KB',245,'Confirm the current form revision and local electronic alternatives.','https://www.tn.gov/content/dam/tn/education/nonpublic/Independent_Home_School_Requirements.pdf'),
('US-VA-KB',248,'Keep the age exception limited to progress and check the live code history.',null),
('US-WI-FILING-KB',248,'Retain the missing sample alert. Check a current blank form or a revised official source list.','https://dpi.wi.gov/sites/default/files/imce/parental-education-options/pdf/home%20based%20statutes.pdf#page=2'),
('US-WI-KB',245,'Keep the nomination pending and check transfer and district changes before switching.','https://sms.dpi.wi.gov/HomeSchoolParent/'),
('US-WV-ASSURANCE-KB',247,'Historic PDFs for runs 243 and 247 remain unavailable. Require an independently reviewed baseline if originals cannot be recovered.',null),
('US-WV-KB',248,'Compare the operative subsection and preserve the separate board route.','https://code.wvlegislature.gov/pdf/18-8-1/'))
select n.id as source_id,n.original_run,e.version,e.url,e.run_id,e.outcome,e.detail,
case when e.run_id is null then 'Recheck source identity'
 when e.issue and e.outcome<>'failed' then 'Stale observation'
 when e.run_id<>n.original_run then case when e.outcome='unchanged' then 'Recheck prior hold after successful fetch' else 'Inspect newer observation' end
 when e.outcome='changed' and e.needs_content_comparison=false then 'Captured difference explained'
 when e.outcome='changed' then 'Compare editions'
 when e.outcome='baseline' and e.candidate_note is not null then 'First capture matches mirror'
 when e.outcome='baseline' then 'Review initial capture'
 when e.delivery_evidence is not null then 'Secondary delivery only'
 when e.detail='HTTP 404' and n.id='US-WI-FILING-KB' then 'Missing sample'
 when e.detail='HTTP 404' and e.candidate_note is not null then 'Check replacement nomination'
 when e.detail='HTTP 403' then 'Primary access denied'
 else 'Inspect manually' end as next_check,
 case when e.run_id=n.original_run then n.task end as original_task,
 case when e.run_id=n.original_run then n.additional_url end as comparison_url,
 e.related_url,e.candidate_note,e.finding
from notes n left join authority_enrolment_private.source_exception_evidence_2412 e on e.source_id=n.id and e.original_run=n.original_run;
revoke all on authority_enrolment_private.reference_followup_2412,authority_enrolment_private.capture_comparisons_2412 from public,anon,authenticated,service_role;