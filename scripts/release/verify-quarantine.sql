-- Staging only. Verify containment before reviews start. Never grants release.
begin read only;
set local search_path=authority_enrolment_private,pg_catalog;
with expected as (select region from statutory_checks()),
orgs as materialized (select id,name,(select count(distinct user_id) from staff where authority_id=o.id and active and is_registrar) registrars from organisations o where suspended_at is null and verified_at is not null), live as materialized (select id,registrars,item->>'jurisdiction' region,item#>>'{release,state}' state,item#>>'{release,blocker}' blocker,item#>'{release,canStage}' stageable,item->'audit' audit from orgs cross join lateral jsonb_array_elements(regulatory_register(id)) item) 
, register as (select * from live)
, metrics as (
 select o.name,o.registrars,count(r.id) as rows_checked,
 count(distinct r.region) filter(where e.region is not null) as covered,
 count(r.id) filter(where r.state is distinct from 'Quarantined'
   or r.stageable is distinct from 'false'::jsonb or nullif(btrim(r.blocker),'') is null
   or (r.region in ('US-AL','US-NY','US-WI') and r.blocker is distinct from 'Primary evidence outstanding')) unsafe_rows,
 count(r.id) filter(where jsonb_array_length(r.audit#>'{checkpoint,currency,manual}')>0) manual_regions,
 count(r.id) filter(where r.blocker='Primary evidence outstanding') evidence_holds
 from orgs o left join register r on r.id=o.id left join expected e on r.region=e.region
 group by o.id,o.name,o.registrars
)
select case when (select count(*) from expected)=63 and count(*)=2 and
 bool_and(rows_checked=63 and covered=63 and unsafe_rows=0 and evidence_holds=3)
 and not exists(select from release_decisions)
 then 'QUARANTINE VERIFIED' else 'INVESTIGATE' end containment,
 'HOLD' disposition,jsonb_agg(to_jsonb(metrics) order by name) authorities from metrics;
rollback;
