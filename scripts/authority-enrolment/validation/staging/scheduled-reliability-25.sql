-- Read only. Two consecutive UTC cycles beginning on the date below.
-- Use cron execution and issue time together. Manual runs do not qualify.
with calendar as (
 select dayno,shard, timestamptz '2026-12-22 18:17:00+00' + make_interval(days=>dayno,hours=>shard) slot
 from generate_series(0,1) dayno cross join generate_series(0,5) shard
), slots as (
 select c.*, j.jobname, j.schedule, d.start_time,d.end_time,d.status,
 r.id,r.claimed,count(r.id) over(partition by dayno,c.shard) n
 from calendar c
 left join cron.job j on j.jobname=case when c.shard=0 then 'governance-source-watch' else 'governance-coverage-'||c.shard end
 left join cron.job_run_details d on d.jobid=j.jobid and d.start_time>=slot and d.start_time<slot+interval '5 minutes'
 left join authority_enrolment_private.watch_runs r on r.shard=c.shard and r.retry_of is null
 and r.issued between d.start_time and d.end_time and d.status='succeeded'
), readings as (
 select s.dayno,s.slot,s.shard,s.id,s.status,g.source_id,g.version,g.jurisdiction,
 case when now()<s.slot then 'pending'
 when s.n<>1 or s.claimed is null then 'invalid batch'
 when obs.n<>1 then 'missing or duplicate'
 when obs.good then 'retrieved'
 when retry.n=1 and retry.good then 'retry only'
 else 'failed' end result,
 obs.changed,obs.detail
 from slots s join authority_enrolment_private.watch_groups g using(shard)
 cross join lateral (
 select count(*) n, bool_and(outcome in ('unchanged','baseline','changed') and fingerprint is not null) good,
 bool_or(outcome='changed') changed,min(detail) detail
 from authority_enrolment_private.watch_log l where l.run_id=s.id and
 (l.source_id,l.jurisdiction,l.version)=(g.source_id,g.jurisdiction,g.version)
 ) obs
 cross join lateral (
 select count(*) n,bool_and(outcome in ('unchanged','baseline','changed') and fingerprint is not null) good
 from authority_enrolment_private.watch_runs r join authority_enrolment_private.watch_log l on l.run_id=r.id
 where r.retry_of=s.id and r.shard=s.shard and r.claimed is not null and
 r.issued>=s.slot+interval '6 hours' and r.issued<s.slot+interval '6 hours 5 minutes' and
 (l.source_id,l.jurisdiction,l.version)=(g.source_id,g.jurisdiction,g.version)
 ) retry
)
select case when source_id like '%-P22' then 'supplemental' else 'original' end cohort,
 source_id,version,jurisdiction,
 case when count(*)<>2 or count(distinct dayno)<>2 then 'invalid batch'
 when bool_or(result='pending') then 'pending'
 when bool_and(result='retrieved') then 'both first passes'
 when bool_or(result in ('missing or duplicate','invalid batch')) then 'incomplete'
 when bool_and(result in ('retrieved','retry only')) then 'retry dependent'
 else 'unresolved' end reliability,
 array_agg(result order by dayno) outcomes,array_agg(id order by dayno) runs,
 bool_or(changed) first_pass_change
 from readings group by jurisdiction,source_id,version order by cohort,jurisdiction,source_id;
