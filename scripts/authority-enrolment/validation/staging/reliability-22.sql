-- Actual historic first attempts, including versions that have since changed.
select r.issued::date as day,count(distinct r.id) batches,count(*) observations,
 count(distinct(l.jurisdiction,l.source_id,l.version)) distinct_versions,
 count(*) filter(where l.fingerprint is not null and l.outcome in ('baseline','unchanged','changed')) as passed
from cron.job_run_details c join authority_enrolment_private.watch_runs r on r.shard=c.jobid-1 and r.issued between c.start_time and c.end_time
join authority_enrolment_private.watch_log l on l.run_id=r.id
where c.status='succeeded' and c.jobid between 1 and 6 and r.retry_of is null
group by r.issued::date order by 1;

-- Scheduled daily coverage only. Include incomplete days, absent jobs and
-- mismatched versions. Extra trials never count as a regular sweep.
with days as (select generate_series(date '2026-12-20',date '2026-12-23',interval '1 day')::date d),
slots as (
 select d,i shard,((d+time '18:17') at time zone 'UTC')+i*interval '1 hour' as t
 from days cross join generate_series(0,5) i
), actual as (
 select s.*,c.runid job,c.status,r.id,r.claimed
 from slots s left join cron.job_run_details c on c.jobid=s.shard+1
 and c.start_time>=s.t and c.start_time<s.t+interval '1 minute'
 left join authority_enrolment_private.watch_runs r on r.shard=s.shard and r.retry_of is null
 and r.issued between c.start_time and c.end_time
), coverage as (
 select d,g.source_id,g.version,count(l.run_id) n,
 bool_and(l.outcome in ('baseline','unchanged','changed') and l.fingerprint is not null) ok,
 bool_or(exists(select from authority_enrolment_private.watch_runs rr
 join authority_enrolment_private.watch_log l2 on l2.run_id=rr.id
 where rr.retry_of=l.run_id and (l2.jurisdiction,l2.source_id,l2.version)=(l.jurisdiction,l.source_id,l.version)
 and l2.outcome in ('baseline','changed','unchanged') and l2.fingerprint is not null)) retry_ok
 from actual a join authority_enrolment_private.watch_groups g on g.shard=a.shard
 left join authority_enrolment_private.watch_log l on l.run_id=a.id and a.status='succeeded' and a.claimed is not null
 and (l.jurisdiction,l.source_id,l.version)=(g.jurisdiction,g.source_id,g.version)
 group by d,g.source_id,g.version
)
select d,count(*) filter(where n=1) as current_versions_seen,
 count(*) filter(where n=1 and ok) first_pass,
 count(*) filter(where n=1 and not ok and retry_ok) recovered,
 count(*) filter(where n<>1) missing_or_duplicate,
 (select count(*)=6 and count(distinct id)=6 and count(distinct shard)=6 and count(claimed)=6
 and bool_and(status='succeeded') from actual a where a.d=c.d) six_batches
from coverage c group by d order by d;

-- Run read-only in staging. Set the two arrays to the six first-pass run IDs
-- for each sweep. Missing and duplicate observations cannot count as success.
with picks(cycle, ids) as (values
 (1,array[158,159,160,161,162,163]::bigint[]),
 (2,array[164,165,166,167,168,169]::bigint[])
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

select item#>>'{release,state}' state,count(*) n from (select authority_id from authority_enrolment_private.staff where active and is_registrar limit 1) r cross join lateral jsonb_array_elements(authority_enrolment_private.regulatory_register(r.authority_id)) item group by 1;