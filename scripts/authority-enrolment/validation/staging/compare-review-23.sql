-- Run read-only in staging. Set the two arrays to the six first-pass run IDs
-- for each sweep. Missing and duplicate observations cannot count as success.
with picks(cycle, ids) as (values
 (1,array[170,171,172,173,174,175]::bigint[]),
 (2,array[176,177,178,179,180,181]::bigint[])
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

select r->>'source' id,o->>'source' alternate,o->>'eligible' eligible from (select authority_id from authority_enrolment_private.staff where active and is_registrar limit 1) a cross join lateral jsonb_array_elements(authority_enrolment_private.recovery_report(a.authority_id)) r cross join lateral jsonb_array_elements(r->'options') o where o->>'source' like '%-P22';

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

select count(*) n,count(*) filter(where item#>>'{audit,checkpoint,currency,review}' like '4.8P.23%') updated,count(*) filter(where item#>>'{release,state}'='Quarantined') held,count(*) filter(where item#>>'{audit,checkpoint,currency,gapReview}' like 'Open%') gaps from (select authority_id from authority_enrolment_private.staff where active and is_registrar limit 1) r cross join lateral jsonb_array_elements(authority_enrolment_private.regulatory_register(r.authority_id)) item;

-- Audit-only counts. No names, MFA secrets or tickets.
select (select count(*) from authority_enrolment_private.source_actions) fallback_actions,
 (select count(*) from authority_enrolment_private.release_decisions) release_decisions,
 (select count(*) from authority_enrolment_private.framework_sources where source_id like '%-P22') bindings;
select run_id,source_id,outcome,fingerprint from authority_enrolment_private.watch_log
where source_id in ('US-CT-PA26-37-P22','US-WI-DPI-FAQ-P22') and run_id between 158 and 181 order by run_id,source_id;