-- Run read-only in staging. Set the two arrays to the six first-pass run IDs
-- for each sweep. Missing and duplicate observations cannot count as success.
with picks(cycle, ids) as (values
 (1,array[200,201,202,203,204,205]::bigint[]),
 (2,array[206,207,208,209,210,211]::bigint[])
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
