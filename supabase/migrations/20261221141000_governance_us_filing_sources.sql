-- Preserve earlier citations and failed checks. Use the live filing system for the current brief.
insert into authority_enrolment_private.legal_sources
 (jurisdiction,source_id,version,title,kind,scope_note,status,url,researched_on,review_due) values
 ('US-WI','US-WI-HOMER-KB',1,'Wisconsin DPI · PI-1206 reporting portal','form','Current filing and district access','reference','https://sms.dpi.wi.gov/HomeSchoolParent/','2026-12-21','2027-03-21'),
 ('US-WI','US-WI-STATUTE-KB',1,'Wisconsin Statutes §118.165','legislation','Section 118.165(1) program criteria and instructional hours','reference','https://docs.legis.wisconsin.gov/statutes/statutes/118/165','2026-12-21','2027-03-21');
insert into authority_enrolment_private.framework_sources
 select jurisdiction,1,source_id,version from authority_enrolment_private.legal_sources
 where jurisdiction='US-WI' and source_id in ('US-WI-HOMER-KB','US-WI-STATUTE-KB') and version=1;
insert into authority_enrolment_private.knowledge_editions
 select jurisdiction,3,source_id,version,'Reporting',title,
 'Submit the PI-1206 report for the applicable year through HOMER and keep the submitted report.',
 'Check district moves and withdrawal timing. Verify the current filing year on the portal.',
 null,researched_on,review_due from authority_enrolment_private.legal_sources
 where source_id='US-WI-HOMER-KB' and version=1;
