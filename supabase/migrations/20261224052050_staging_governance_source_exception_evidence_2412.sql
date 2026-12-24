-- Staging only. No writes to source history, actions, reviews or decisions.
create view authority_enrolment_private.source_change_evidence_2412 with (security_invoker=true) as
with pinned(source_id,version,previous_run,run_id,old_hash,new_hash,finding) as (values
('AU-QLD-ASSURANCE-KB',1,58,249,'0b4591ab5405eddf89c93db1fa53fb06bf0b144006d32de9c22eb17e7b92314a','19f9d236db32e8e64ca44dd45b77b148a9dc42cd2e93b774bb016a28381a5e94','Typography and last updated date'),
('AU-SA-PLAN-KB',1,15,99,'aa054efa59e0f76200a8d977a0f9961e837627dbebe7aff2f4390b8dec303779','f00f7d4030f78224e4156b5c26c11e0238de4e9a929f85201a0add12f5e24e47','Print date'),
('AU-SA-PLAN-KB',1,99,240,'f00f7d4030f78224e4156b5c26c11e0238de4e9a929f85201a0add12f5e24e47','7829c2187794f923ed0ef422bc058638c8596f6ad5b9420ab1ae9f14b18c2902','Print date'),
('AU-SA-PLAN-KB',1,240,247,'7829c2187794f923ed0ef422bc058638c8596f6ad5b9420ab1ae9f14b18c2902','e51204ebfdabc6b9190387623f2d6726313fb850b5449cfac5f9c51cd7df087a','Print date'),
('AU-TAS-P1-STANDARDS-KB',1,60,116,'81cf76b69b7a0b2acda4f3e607f9c95c2d6e35e9a92f82046cecd6284d14ba90','dad566f728034e5ec822f3620d63d3327069b2f2af25a36c7332a28c62dcd438','Historical annotation requires review'),
('AU-TAS-P1-STANDARDS-KB',1,116,123,'dad566f728034e5ec822f3620d63d3327069b2f2af25a36c7332a28c62dcd438','81cf76b69b7a0b2acda4f3e607f9c95c2d6e35e9a92f82046cecd6284d14ba90','Historical annotation requires review'),
('US-CA-KB',2,125,131,'7807d312af6a0cc320cb719f864c2705a2264249027548f23467171083171375','70196ce04ad73e3ec528ea3e501fda2cbb1ddf271bacad51298b9a28e787fcf1','Trending order or review date formatting'),
('US-CA-KB',2,131,240,'70196ce04ad73e3ec528ea3e501fda2cbb1ddf271bacad51298b9a28e787fcf1','ba82e3efdbcd65d1676fa4162ecc30940c17e47816b25a017130bc571297178a','Trending order or review date formatting'),
('US-CA-KB',2,240,247,'ba82e3efdbcd65d1676fa4162ecc30940c17e47816b25a017130bc571297178a','7c1e1eb573af1c6c6781349bbe3055a90729901a0ee8e6054b92433f29cdaa83','Trending order or review date formatting'),
('US-CA-ROUTE-KB',1,180,248,'5437ca429d0be5d073ee0cba9c6b514830e9f5efb18b34e9a89e32f0deed079e','65de26f1d7441fa8a6f026a373c15f6d1b22ba93b339619007fe52f4c438660e','Trending order'),
('US-NY-10',1,1,104,'9eed48b8c064be795b12fff27bae841ffb15b854293ca7ef8101c4dce2c02ae6','043a7fda1c229f72652fd5b2f525c95a67701cf7b1fea1b43d2aa969bd1c9e29','Footer navigation'),
('US-NY-10',1,104,106,'043a7fda1c229f72652fd5b2f525c95a67701cf7b1fea1b43d2aa969bd1c9e29','9eed48b8c064be795b12fff27bae841ffb15b854293ca7ef8101c4dce2c02ae6','Footer navigation'),
('US-VA-KB',2,31,97,'227bea3b880715d7c44c3f91b724b45b546b8faa5dd98481f165e813e0e84c88','e2ba6062c6059812ed04f996ea36e6c3c71d29994046a12190b61b6933765959','Virginia Law Library footer'),
('US-VA-KB',2,97,110,'e2ba6062c6059812ed04f996ea36e6c3c71d29994046a12190b61b6933765959','227bea3b880715d7c44c3f91b724b45b546b8faa5dd98481f165e813e0e84c88','Virginia Law Library footer'),
('US-VA-KB',2,110,133,'227bea3b880715d7c44c3f91b724b45b546b8faa5dd98481f165e813e0e84c88','e2ba6062c6059812ed04f996ea36e6c3c71d29994046a12190b61b6933765959','Virginia Law Library footer'),
('US-VA-KB',2,133,138,'e2ba6062c6059812ed04f996ea36e6c3c71d29994046a12190b61b6933765959','227bea3b880715d7c44c3f91b724b45b546b8faa5dd98481f165e813e0e84c88','Virginia Law Library footer'),
('US-VA-KB',2,138,144,'227bea3b880715d7c44c3f91b724b45b546b8faa5dd98481f165e813e0e84c88','29d75cb28a9f14f922d9d65142d60f0ea97b28952b29b074b59f9746429ea675','Conflicting page title requires review'),
('US-VA-KB',2,144,150,'29d75cb28a9f14f922d9d65142d60f0ea97b28952b29b074b59f9746429ea675','227bea3b880715d7c44c3f91b724b45b546b8faa5dd98481f165e813e0e84c88','Conflicting page title requires review'),
('US-VA-KB',2,150,180,'227bea3b880715d7c44c3f91b724b45b546b8faa5dd98481f165e813e0e84c88','e2ba6062c6059812ed04f996ea36e6c3c71d29994046a12190b61b6933765959','Virginia Law Library footer'),
('US-VA-KB',2,180,186,'e2ba6062c6059812ed04f996ea36e6c3c71d29994046a12190b61b6933765959','227bea3b880715d7c44c3f91b724b45b546b8faa5dd98481f165e813e0e84c88','Virginia Law Library footer'),
('US-VA-KB',2,186,234,'227bea3b880715d7c44c3f91b724b45b546b8faa5dd98481f165e813e0e84c88','dfc7a073d334eec1ce17d3d4973808915fc1fd57a4ef97591b9981e73cd4c1da','Chapter heading date'),
('US-VA-KB',2,234,248,'dfc7a073d334eec1ce17d3d4973808915fc1fd57a4ef97591b9981e73cd4c1da','2830e8588fb01532d292dc51634eb9d0e7946d16e7db060f024871d1eb357e1e','Chapter heading date'),
('US-WV-KB',2,150,162,'92859feaffd3bc078f5c07f4c263e64fed1c9a76d97f8e945cc4d4345d8a8c94','3ef86c15cc6223fdfb161f0f915877467f687972666b77959cee719c83cb6df7','Load time'),
('US-WV-KB',2,162,168,'3ef86c15cc6223fdfb161f0f915877467f687972666b77959cee719c83cb6df7','9ef0a5f4b6d324de5db6bfa0169e6403d31163ba567fd6352376e6fc0e2f6663','Load time'),
('US-WV-KB',2,168,174,'9ef0a5f4b6d324de5db6bfa0169e6403d31163ba567fd6352376e6fc0e2f6663','ce2d93a6f7368844d24f77e946ee2881ba1fb07085ef741b474c2a4a99998239','Load time'),
('US-WV-KB',2,174,180,'ce2d93a6f7368844d24f77e946ee2881ba1fb07085ef741b474c2a4a99998239','3cb268090f313bb6481f7e5bc13995267455c8a27b748888912869b7e53242d9','Load time'),
('US-WV-KB',2,180,186,'3cb268090f313bb6481f7e5bc13995267455c8a27b748888912869b7e53242d9','74f165df545923e420d4f3cfb20fd3a022bde3e5a3114556a8e4d46273844c00','Load time'),
('US-WV-KB',2,186,192,'74f165df545923e420d4f3cfb20fd3a022bde3e5a3114556a8e4d46273844c00','18cb5bd3f0f76128b044415247593262ad1bdf633f41ac73001a2146f0edc642','Load time'),
('US-WV-KB',2,192,198,'18cb5bd3f0f76128b044415247593262ad1bdf633f41ac73001a2146f0edc642','72c9a5cd9717028d90d9b27b8886a524a6831859d10c18b2b852a1c73a30ec24','Load time'),
('US-WV-KB',2,198,204,'72c9a5cd9717028d90d9b27b8886a524a6831859d10c18b2b852a1c73a30ec24','561680e98aabf6588205cce8e50a39c117e7e044373bed24011624b02119feee','Load time'),
('US-WV-KB',2,204,210,'561680e98aabf6588205cce8e50a39c117e7e044373bed24011624b02119feee','4514e40df454405ccd10ceb04059ec94d061f25811e53b3429d878da2058fd02','Load time'),
('US-WV-KB',2,210,216,'4514e40df454405ccd10ceb04059ec94d061f25811e53b3429d878da2058fd02','98b045b23c4199e56fdd982a64a65c632b8fcccb2085f9bb5b59e5b61aaff43c','Load time'),
('US-WV-KB',2,216,222,'98b045b23c4199e56fdd982a64a65c632b8fcccb2085f9bb5b59e5b61aaff43c','dc3cc1fee7a4089459bdb4a4f8e0286f899b010145b0fe7e2eda8c32bdf3abab','Load time'),
('US-WV-KB',2,222,228,'dc3cc1fee7a4089459bdb4a4f8e0286f899b010145b0fe7e2eda8c32bdf3abab','0b93c87b2a830d0758dbd4845668ac7dfaf1bfe9ff4001f6fdd483a10a5047d2','Load time'),
('US-WV-KB',2,228,234,'0b93c87b2a830d0758dbd4845668ac7dfaf1bfe9ff4001f6fdd483a10a5047d2','6d49022651c5c9db160077d5fa644c3ca802ef5efda5360031fcf9d2ba685f31','Load time'),
('US-WV-KB',2,234,241,'6d49022651c5c9db160077d5fa644c3ca802ef5efda5360031fcf9d2ba685f31','dc6d9297493838a9d5e05f63a93311f03edee259b0a81739bc795569315e6b95','Load time'),
('US-WV-KB',2,241,248,'dc6d9297493838a9d5e05f63a93311f03edee259b0a81739bc795569315e6b95','cdb875e2c7dcd0495c7a907af5f12f2795c92efe601bcb0ad8edba52677c3591','Load time')
), chain as (
 select jurisdiction,source_id,version,run_id,outcome,fingerprint,lag(run_id) over w previous_run,
 lag(fingerprint) over w old_hash
 from authority_enrolment_private.watch_log where sample is not null
 window w as (partition by jurisdiction,source_id,version order by run_id)
)
select c.jurisdiction,c.source_id,c.version,c.previous_run,c.run_id,c.old_hash,c.fingerprint new_hash,
 coalesce(p.finding,case when c.source_id='US-WV-ASSURANCE-KB' then 'PDF bytes changed. Compare editions' else 'Unclassified change' end) finding,
 (p.finding is null or p.finding like '%requires review') needs_content_comparison
 from chain c left join pinned p on (p.source_id,p.version,p.previous_run,p.run_id,p.old_hash,p.new_hash) =
 (c.source_id,c.version,c.previous_run,c.run_id,c.old_hash,c.fingerprint)
 where c.outcome='changed';
revoke all on authority_enrolment_private.source_change_evidence_2412 from public,anon,authenticated,service_role;
create view authority_enrolment_private.source_exception_evidence_2412 with (security_invoker=true) as
with scope(source_id,version,url,original_run) as (values ('AU-ACT-KB',2,'https://www.act.gov.au/education-and-training/find-a-school-and-enrol/home-education-home-schooling',245),
('AU-NT-KB',2,'https://service.nt.gov.au/services/education-training/apply-home-education',247),
('AU-NT-PROGRAM-KB',1,'https://nt.gov.au/learning/primary-and-secondary-students/home-education',248),
('AU-QLD-ASSURANCE-KB',1,'https://education.qld.gov.au/schools-educators/other-education/home-education/registration',249),
('AU-SA-KB',2,'https://www.education.sa.gov.au/students/curriculum-and-learning/home-education',246),
('AU-SA-PLAN-KB',1,'https://www.sa.gov.au/topics/education-and-learning/schools/alternative-schooling/home-education',247),
('AU-TAS-ASSURANCE-KB',1,'https://oer.tas.gov.au/wp-content/uploads/2025/07/VD4228-Office-of-the-Education-Registrar_NEW-Registration_FINAL.pdf',248),
('GB-NIR-KB',2,'https://www.eani.org.uk/parents/other-help-for-parents/educating-your-child-at-home',246),
('US-CA-KB',2,'https://www.cde.ca.gov/SP/PS/schoolingathomefaq.asp',247),
('US-CA-ROUTE-KB',1,'https://www.cde.ca.gov/Sp/ps/affidavit.asp',248),
('US-CT-ROUTE-KB',1,'https://www.cga.ct.gov/2026/act/Pa/pdf/2026PA-00037-R00HB-05468-PA.PDF',246),
('US-DE-KB',2,'https://education.delaware.gov/families/k12/homeschools-and-private-schools/annual-reporting/',245),
('US-HI-FILING-KB',1,'https://hawaiipublicschools.org/wp-content/uploads/FAQ-02-2026.pdf',249),
('US-MS-KB',2,'https://mdek12.org/ocsa/home-school/',248),
('US-NY-9',1,'https://www.nysed.gov/nonpublic-schools/home-instruction',244),
('US-NY-QA-KB',1,'https://www.nysed.gov/nonpublic-schools/home-instruction-questions-and-answers',247),
('US-TN-KB',2,'https://www.tn.gov/content/dam/tn/education/nonpublic/Frequently_Asked_Questions_Home_School.pdf',249),
('US-TN-ROUTE-KB',1,'https://www.tn.gov/content/dam/tn/education/nonpublic/Intent_to_Home_School_Form_updated.pdf',245),
('US-VA-KB',2,'https://law.lis.virginia.gov/vacode/title22.1/chapter14/section22.1-254.1/',248),
('US-WI-FILING-KB',1,'https://dpi.wi.gov/sites/default/files/imce/parental-education-options/pdf/PI-1206_sample_form.pdf',248),
('US-WI-KB',2,'https://dpi.wi.gov/sites/default/files/imce/parental-education-options/Home-Based/home-faq-2022-9.pdf',245),
('US-WV-ASSURANCE-KB',1,'https://code.wvlegislature.gov/pdf/18-8-1/',247),
('US-WV-KB',2,'https://code.wvlegislature.gov/18-8-1/',248)),
copies(source_id,alt_id,alt_version,alt_url,alt_digest,scope_note) as (values ('US-CT-ROUTE-KB','US-CT-PA26-37-P22',1,'https://prdext2.cga.ct.gov/2026/ACT/PA/PDF/2026PA-00037-R00HB-05468-PA.PDF','14e78ca905a902612a9310ec6d0e8ca41220fa59316ac473c78cd800db86d3ef','Matching copy of first baseline'),
('US-HI-FILING-KB','US-HI-ASSURANCE-KB',1,'https://hawaiipublicschools.org/wp-content/uploads/FAQ-DOE-02-2026.pdf','38601f72d374acd349c6fdb54e19d965cb2b727b8621a091a7385e7962700dcd','Revised FAQ candidate'),
('US-WI-KB','US-WI-DPI-FAQ-P22',1,'https://dpi.wi.gov/media/27643/download?inline','f1fa53ba24f6000c0d48a1156007efb0cf6d3d99df945c852ba335613eb674be','Publisher FAQ candidate'),
('US-WI-FILING-KB','US-WI-HOMER-KB',1,'https://sms.dpi.wi.gov/HomeSchoolParent/','a9af33664ad5e970ccfe52914f4e333de4eafe615d7f85be21740ca28cfbde91','Portal only. Sample still missing'),
('US-WV-ASSURANCE-KB','US-WV-KB',2,'https://code.wvlegislature.gov/18-8-1/','cdb875e2c7dcd0495c7a907af5f12f2795c92efe601bcb0ad8edba52677c3591','HTML context only. Compare PDF editions')),
repeat_check(source_id,version,run_id,url,raw_sha256) as (values ('US-NY-9',1,244,'https://www.nysed.gov/nonpublic-schools/home-instruction','a395b56355fc3776928183436f17a0241ac23540b47260daac22713b83f12f2e'),
('US-MS-KB',2,248,'https://mdek12.org/ocsa/home-school/','9a3f98ef83bce928521983c9f2013e15b08c7c359ab33ef6c6fa1416d7d6916b'),
('US-NY-QA-KB',1,247,'https://www.nysed.gov/nonpublic-schools/home-instruction-questions-and-answers','2023a0f9bc29349d9bb66dd5a0d049a712b7eed6517b5187ff81c5087838f62e'))
select x.source_id,x.version,x.url,x.original_run,h.jurisdiction,h.run_id,h.outcome,h.detail,h.issue,
 d.finding,d.needs_content_comparison,
 case when r.raw_sha256 is not null then 'Two matching HTTPS responses on 24 Dec 2026. Runs 51516470078 and 51516684898' end as delivery_evidence,
 r.raw_sha256, a.source_id as related_record,a.url as related_url,a.run_id as related_run,
 case when a.issue=false and a.outcome='unchanged' and l.fingerprint=c.alt_digest
 and (x.source_id<>'US-CT-ROUTE-KB' or p.fingerprint=l.fingerprint)
 then c.scope_note end as candidate_note
from scope x
left join authority_enrolment_private.source_health h using(source_id,version,url)
left join authority_enrolment_private.watch_log p on (p.source_id,p.version,p.run_id)=(h.source_id,h.version,h.run_id)
left join authority_enrolment_private.source_change_evidence_2412 d on (d.source_id,d.version,d.run_id)=(h.source_id,h.version,h.run_id)
left join repeat_check r on (r.source_id,r.version,r.url,r.run_id)=(h.source_id,h.version,h.url,h.run_id)
left join copies c on c.source_id=h.source_id and x.original_run=h.run_id
left join authority_enrolment_private.source_health a on (a.source_id,a.version,a.url,a.jurisdiction)=(c.alt_id,c.alt_version,c.alt_url,h.jurisdiction)
left join authority_enrolment_private.watch_log l on (l.source_id,l.version,l.run_id)=(a.source_id,a.version,a.run_id);
revoke all on authority_enrolment_private.source_exception_evidence_2412 from public,anon,authenticated,service_role;
do $check$
begin
 if (select count(*) from authority_enrolment_private.source_exception_evidence_2412)<>23
 or exists (select from pg_class c cross join (values('anon'),('authenticated'),('service_role')) r(role_name)
 where c.relnamespace='authority_enrolment_private'::regnamespace and c.relname in ('source_change_evidence_2412','source_exception_evidence_2412') and has_table_privilege(r.role_name,c.oid,'SELECT'))
 then raise exception 'Check exception count and private grants';end if;
end $check$;
