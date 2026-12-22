-- Read-only staging checks. Count accounts per authority. Only a human reviewer
-- can attest that separate accounts represent independent people.
with identities as (
 select distinct s.authority_id, s.user_id,
 u.email_confirmed_at is not null and u.deleted_at is null
 and (u.banned_until is null or u.banned_until<=now()) and exists (
 select from auth.mfa_factors f where f.user_id=s.user_id and f.status='verified') as ready
 from authority_enrolment_private.staff s join auth.users u on u.id=s.user_id
 where s.active and s.is_registrar
)
select count(*) as active_accounts,count(*) filter(where ready) as confirmed_with_mfa,
 case when count(*) filter(where ready)>=2 then 'Check human independence and fresh MFA sessions'
 else 'Insufficient verified accounts' end as onboarding
from identities group by authority_id;

-- Diagnostics are transient. Always compare each one with the registered identity,
-- the job receipt and the exact alternative. Do not use these results to grant approval.
with pins(id,version,primary_url,alternative,expected) as (values
 ('GB-SCT-KB',2,'https://www.gov.scot/publications/home-education-guidance-2/pages/3/','https://www.gov.scot/binaries/content/documents/govscot/publications/advice-and-guidance/2025/01/home-education-guidance-2/documents/home-education-guidance/home-education-guidance/govscot%253Adocument/home-education-guidance.pdf','39ffd8de93f6d62f963e86c915c7c073c9c9365cd03cc404f60954688cb9bcc2'),
 ('GB-SCT-CONTACT-KB',1,'https://www.gov.scot/publications/home-education-guidance-2/pages/4/','https://www.gov.scot/binaries/content/documents/govscot/publications/advice-and-guidance/2025/01/home-education-guidance-2/documents/home-education-guidance/home-education-guidance/govscot%253Adocument/home-education-guidance.pdf','39ffd8de93f6d62f963e86c915c7c073c9c9365cd03cc404f60954688cb9bcc2'),
 ('US-CT-ROUTE-KB',1,'https://www.cga.ct.gov/2026/act/Pa/pdf/2026PA-00037-R00HB-05468-PA.PDF','https://prdext2.cga.ct.gov/2026/ACT/PA/PDF/2026PA-00037-R00HB-05468-PA.PDF','14e78ca905a902612a9310ec6d0e8ca41220fa59316ac473c78cd800db86d3ef'),
 ('AU-NT-KB',2,'https://service.nt.gov.au/services/education-training/apply-home-education','https://nt.gov.au/__data/assets/pdf_file/0020/227270/home-education-application-form.pdf',null),
 ('US-MS-KB',2,'https://mdek12.org/ocsa/home-school/','https://mdek12.org/wp-content/uploads/sites/12/2026/09/Certificate-of-Enrollment-09.17.2026.pdf',null),
 ('US-TN-KB',2,'https://www.tn.gov/content/dam/tn/education/nonpublic/Frequently_Asked_Questions_Home_School.pdf','https://comptroller.aem.extglb.tn.gov/content/dam/tn/education/nonpublic/Home_School_FAQ.pdf',null),
 ('AU-NT-PROGRAM-KB',1,'https://nt.gov.au/learning/primary-and-secondary-students/home-education','https://nt.gov.au/__data/assets/pdf_file/0007/1564729/exemplar-self-developed-home-education-curriculum-yr4.PDF',null),
 ('US-TN-ROUTE-KB',1,'https://www.tn.gov/content/dam/tn/education/nonpublic/Intent_to_Home_School_Form_updated.pdf','https://www.tn.gov/content/dam/tn/education/nonpublic/hm_sch_intent_to_home_school.pdf','8823e513db90c057d282995cba5642f29c8909bdae7eddbcce74666d3c834f8f'),
 ('US-WI-STATUTE-KB',1,'https://docs.legis.wisconsin.gov/statutes/statutes/118/165','https://docs.legis.wisconsin.gov/statutes/statutes/118.pdf','336fd305081a22db169a2b57905c75c4290c716e70a9d4918a45419834820cf2'),
 ('US-WI-KB',2,'https://dpi.wi.gov/sites/default/files/imce/parental-education-options/Home-Based/home-faq-2022-9.pdf','https://dpi.wi.gov/parental-education-options/home-based',null),
 ('US-CA-ROUTE-KB',1,'https://www.cde.ca.gov/Sp/ps/affidavit.asp','https://www3.cde.ca.gov/psa/',null),
 ('US-CA-KB',2,'https://www.cde.ca.gov/SP/PS/schoolingathomefaq.asp','https://www.cde.ca.gov/sp/ps/homeschool.asp',null),
 ('US-WI-KB',2,'https://dpi.wi.gov/sites/default/files/imce/parental-education-options/Home-Based/home-faq-2022-9.pdf','https://dpi.wi.gov/media/27643/download?inline','f1fa53ba24f6000c0d48a1156007efb0cf6d3d99df945c852ba335613eb674be')
), receipts as (
 select id,case when status_code=200 and content is json then content::jsonb end doc
 from net._http_response where id between 128 and 139
), observations as (
 select doc->>'run' run_ref, item, id request_id from receipts
 cross join lateral jsonb_array_elements(doc->'candidates') c(item)
)
select p.id,p.alternative,r.id as run_id,l.outcome as primary_outcome,
 case when o.item is null then 'No observation'
 when p.expected is not null and p.expected=o.item->>'sha256' then 'Same bytes'
 when p.expected is not null and o.item->>'sha256' is not null then 'Different bytes'
 when o.item->>'textSha256' is not null then 'Markers only'
 else o.item->>'status' end as evidence
from pins p
join authority_enrolment_private.watch_groups g on (g.source_id,g.version,g.url)=(p.id,p.version,p.primary_url)
join authority_enrolment_private.watch_runs r on r.shard=g.shard and r.id between 146 and 157
 and r.retry_of is null and r.claimed is not null
left join authority_enrolment_private.watch_log l on l.run_id=r.id and l.source_id=p.id and l.version=p.version
left join observations o on o.run_ref=r.id::text and o.item->>'id'=p.id and o.item->>'version'=p.version::text
 and coalesce(o.item->>'pdf',o.item->>'page',o.item->>'docx')=p.alternative
order by r.id,p.id;

-- Run read-only in staging. Set the two arrays to the six first-pass run IDs
-- for each sweep. Missing and duplicate observations cannot count as success.
with picks(cycle, ids) as (values
 (1,array[146,147,148,149,150,151]::bigint[]),
 (2,array[152,153,154,155,156,157]::bigint[])
), runs as (
 select p.cycle,r.id,r.shard,r.claimed
 from picks p cross join lateral unnest(p.ids) as t(id)
 join authority_enrolment_private.watch_runs r using(id)
 where r.retry_of is null
), health as (
 select g.jurisdiction,g.source_id,g.version,p.cycle,
 count(l.run_id) observations,
 coalesce(bool_and(l.outcome in ('baseline','unchanged','changed') and l.fingerprint is not null),false) as passed,
 bool_or(l.outcome='changed') as changed
 from authority_enrolment_private.watch_groups g cross join picks p
 left join runs r on r.shard=g.shard and r.cycle=p.cycle and r.claimed is not null
 left join authority_enrolment_private.watch_log l on l.run_id=r.id and
   (l.jurisdiction,l.source_id,l.version)=(g.jurisdiction,g.source_id,g.version)
 group by g.jurisdiction,g.source_id,g.version,p.cycle
), paired as (
 select a.source_id,b.changed,
 case when a.observations<>1 or b.observations<>1 then 'missing or duplicate'
      when a.passed and b.passed then 'both passed'
      when a.passed then 'regression'
      when b.passed then 'recovery'
      else 'both failed' end as result
 from health a join health b using(jurisdiction,source_id,version) where a.cycle=1 and b.cycle=2
)
select result,count(*) sources,count(*) filter(where changed) as latest_changes,
 case when result<>'both passed' then array_agg(source_id order by source_id) end as investigate,
 (select count(*)=12 and count(distinct id)=12 and count(distinct (cycle,shard))=12 and count(claimed)=12 from runs) as distinct_batches
from paired group by result order by result;

select item#>>'{release,state}' state,count(*) n from (select authority_id from authority_enrolment_private.staff where active and is_registrar limit 1) r cross join lateral jsonb_array_elements(authority_enrolment_private.regulatory_register(r.authority_id)) item group by 1;