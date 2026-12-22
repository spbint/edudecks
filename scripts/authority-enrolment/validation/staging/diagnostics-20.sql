-- Read only. Capture staging diagnostics before pg_net response retention expires.
-- Missing trials and unclaimed jobs cannot establish availability.
select r.id as run_id,r.shard,r.claimed,n.id request_id,c.item
from net._http_response n
cross join lateral (select case when n.status_code=200 and n.content is json
 then n.content::jsonb end as doc) d
join authority_enrolment_private.watch_runs r on r.id::text=d.doc->>'run'
cross join lateral jsonb_array_elements(d.doc->'candidates') c(item)
join authority_enrolment_private.watch_log l on l.run_id=r.id and
 l.source_id=c.item->>'id' and l.version::text=c.item->>'version'
where r.id between 140 and 145 and r.claimed is not null
order by r.id,l.source_id;

-- Virginia heading mismatch. Compare the entire stored suffix, not just the excerpts.
with bodies as (
 select run_id,split_part(sample,'Session Information',1) heading,
 substr(sample,strpos(sample,'Session Information')) suffix
 from authority_enrolment_private.watch_log
 where source_id='US-VA-KB' and jurisdiction='US-VA' and version=2
 and run_id in (138,144) and strpos(sample,'Session Information')>0
)
select a.heading earlier,b.heading later,a.suffix=b.suffix as identical_suffix,
length(a.suffix) characters from bodies a cross join bodies b where a.run_id=138 and b.run_id=144;

-- Run read-only in staging. Set the two arrays to the six first-pass run IDs
-- for each sweep. Missing and duplicate observations cannot count as success.
with picks(cycle, ids) as (values
 (1,array[134,135,136,137,138,139]::bigint[]),
 (2,array[140,141,142,143,144,145]::bigint[])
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
