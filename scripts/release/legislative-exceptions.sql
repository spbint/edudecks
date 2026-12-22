-- Staging only. Advisory comparison, never suppress a change or approve a source.
begin read only;
set local search_path=authority_enrolment_private,pg_catalog;
with editions as (
 select distinct on (jurisdiction,source_id) jurisdiction,source_id,version,url
 from legal_sources order by jurisdiction,source_id,version desc
), current_checks as (
 select e.*,l.observed,l.outcome,l.detail,l.fingerprint,l.sample
 from editions e left join lateral (
  select * from watch_log w where (w.jurisdiction,w.source_id,w.version)=(e.jurisdiction,e.source_id,e.version)
  order by observed desc,run_id desc limit 1
 ) l on true
), pairs as (
 select c.*,secondary.result secondary_result,secondary.observed secondary_observed,p.sample prior_sample,p.observed prior_saved,
 case when c.source_id='US-VA-KB' and c.version=2 then
 'Chapter 14[.] Pupils [0-9]{1,2}/[0-9]{1,2}/[0-9]{4} § 22[.]1-254[.]1 '
 when c.source_id='US-WV-KB' and c.version=2 then
 'Loading Articles 0[.][0-9]+ Bill History' end pattern
 from current_checks c
 left join lateral (
  select result,observed from secondary_https_27 h
  where (h.jurisdiction,h.source_id,h.version,h.url)=(c.jurisdiction,c.source_id,c.version,c.url)
  order by observed desc, job desc limit 1
 ) secondary on true
 left join lateral (
  select w.sample,w.observed from watch_log w
  where (w.jurisdiction,w.source_id,w.version)=(c.jurisdiction,c.source_id,c.version)
  and w.observed<c.observed and w.sample is not null
  and w.fingerprint=(
   select prev.fingerprint from watch_log prev
   where (prev.jurisdiction,prev.source_id,prev.version)=(c.jurisdiction,c.source_id,c.version)
   and prev.observed<c.observed and prev.outcome in ('changed','unchanged')
   order by prev.observed desc,prev.run_id desc limit 1)
  order by w.observed desc,w.run_id desc limit 1
 ) p on c.outcome='changed'
), results as (
 select jurisdiction,source_id,version,url,outcome,detail,observed,secondary_result,secondary_observed,prior_saved,
 length(sample) chars,length(prior_sample) prior_chars,
 case when outcome is null then 'Missing observation'
 when outcome='failed' then 'Retrieval failed'
 when outcome='changed' and sample like 'PDF %' then 'Compare archived PDF text'
 when outcome='changed' and length(sample)>1000 and sample<>prior_sample
 and regexp_count(sample,pattern)=1 and regexp_count(prior_sample,pattern)=1
 and regexp_replace(sample,pattern,'')=regexp_replace(prior_sample,pattern,'')
 then 'Only page metadata differs in saved samples. Review required'
 when outcome='changed' then 'Inspect saved texts'
 else 'No comparison' end assessment
 from pairs
)
select count(*) editions,count(distinct jurisdiction) jurisdictions,
 count(*) filter(where outcome='unchanged') unchanged,
 count(*) filter(where outcome='failed') failed,
 count(*) filter(where outcome='changed') changed,
 count(*) filter(where outcome is null) missing,
 jsonb_agg(to_jsonb(results) order by source_id) filter(where outcome is distinct from 'unchanged') exceptions
from results;
rollback;
