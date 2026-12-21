-- A follow-up can only sample transient failures in one completed batch.
alter table authority_enrolment_private.watch_runs add column retry_of bigint unique references authority_enrolment_private.watch_runs;
create view authority_enrolment_private.retry_targets with (security_invoker=true) as
 select l.run_id,l.jurisdiction,l.source_id,l.version,r.shard
 from authority_enrolment_private.watch_log l join authority_enrolment_private.watch_runs r on r.id=l.run_id
 join authority_enrolment_private.watch_groups g using(jurisdiction,source_id,version,shard)
 where r.retry_of is null and l.outcome='failed' and l.detail in
 ('Request timed out','DNS lookup failed','Network or timeout','HTTP 408','HTTP 500','HTTP 502','HTTP 504')
 and r.issued between now()-interval '16 hours' and now()-interval '4 hours'
 and not exists(select from authority_enrolment_private.watch_runs n where n.shard=r.shard and n.id>r.id and n.retry_of is null);
revoke all on authority_enrolment_private.retry_targets from public,anon,authenticated,service_role;
create or replace function public.authority_watch_claim(p_ticket uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare job bigint;
begin
 update authority_enrolment_private.watch_runs set claimed=now()
 where receipt=sha256(uuid_send(p_ticket)) and claimed is null and issued>now()-interval '2 minutes'
 returning id into job;
 if not found then raise insufficient_privilege;end if;
 return jsonb_build_object('run',job,'sources',(select jsonb_agg(to_jsonb(s)||jsonb_build_object(
  'prior',h.fingerprint,'sample',h.sample) order by s.source_id)
  from authority_enrolment_private.watch_groups s
  left join lateral (select fingerprint,sample from authority_enrolment_private.watch_log
   where jurisdiction=s.jurisdiction and source_id=s.source_id and version=s.version and sample is not null
   order by run_id desc limit 1) h on true where exists(select from authority_enrolment_private.watch_runs j where j.id=job and j.shard=s.shard
   and (j.retry_of is null or exists(select from authority_enrolment_private.retry_targets t
    where t.run_id=j.retry_of and t.jurisdiction=s.jurisdiction and t.source_id=s.source_id and t.version=s.version)))));
end $$;

create or replace function public.authority_watch_record(p_run bigint,p_rows jsonb) returns int language plpgsql security definer set search_path='' as $$
declare saved int;
begin
 if not exists(select from authority_enrolment_private.watch_runs where id=p_run and claimed>now()-interval '4 minutes')
 then raise insufficient_privilege;end if;
 insert into authority_enrolment_private.watch_log(run_id,jurisdiction,source_id,version,outcome,fingerprint,sample,priority,detail,previous_excerpt,revised_excerpt)
 select p_run,s.jurisdiction,s.source_id,s.version,
 case when r.digest is null then 'failed' when h.fingerprint is null then 'baseline'
 when h.fingerprint=r.digest then 'unchanged' else 'changed' end,
 r.digest,case when r.digest is distinct from h.fingerprint then r.body end,
 case when r.digest is null then 'Check access' when h.fingerprint is null then 'Baseline'
 when h.fingerprint=r.digest then 'Stable' when r.urgent then 'Priority review' else 'Review' end,
 left(r.detail,160),left(r.before_text,500),left(r.after_text,500)
 from jsonb_to_recordset(p_rows) r(jurisdiction text,source_id text,version int,digest text,body text,urgent boolean,
 detail text,before_text text,after_text text)
 join authority_enrolment_private.watch_groups s using(jurisdiction,source_id,version)
 left join lateral (select fingerprint from authority_enrolment_private.watch_log
  where jurisdiction=s.jurisdiction and source_id=s.source_id and version=s.version and sample is not null
  order by run_id desc limit 1) h on true
 where exists(select from authority_enrolment_private.watch_runs j where j.id=p_run and j.shard=s.shard
   and (j.retry_of is null or exists(select from authority_enrolment_private.retry_targets t
    where t.run_id=j.retry_of and t.jurisdiction=s.jurisdiction and t.source_id=s.source_id and t.version=s.version))) and (r.digest is null and r.body is null or
 (r.digest ~ '^[a-f0-9]{64}$' and length(r.body) between 1 and 150000));
 get diagnostics saved=row_count;
 return saved;
end $$;

create table authority_enrolment_private.source_actions(
 id bigint generated always as identity primary key, authority_id uuid not null references authority_enrolment_private.organisations,
 jurisdiction text not null, source_id text not null, version int not null, run_id bigint,
 actor uuid not null, recorded timestamptz not null default now(),
 operation text not null check(operation in ('manual','nominate','verify','escalate','withdraw')),
 reason text not null check(length(reason) between 12 and 800),
 alternate text, edition int, checked_run bigint, baseline bigint, alternate_baseline bigint,
 foreign key(jurisdiction,source_id,version) references authority_enrolment_private.legal_sources,
 foreign key(run_id,jurisdiction,source_id,version) references authority_enrolment_private.watch_log,
 foreign key(checked_run,jurisdiction,alternate,edition) references authority_enrolment_private.watch_log
);
create index source_action_lookup on authority_enrolment_private.source_actions(authority_id,jurisdiction,source_id,version,id desc);
alter table authority_enrolment_private.source_actions enable row level security;
revoke all on authority_enrolment_private.source_actions from public,anon,authenticated,service_role;
create trigger immutable_actions before update or delete or truncate on authority_enrolment_private.source_actions
 for each statement execute function authority_enrolment_private.reject_evidence_change();

create view authority_enrolment_private.source_health with (security_invoker=true) as
 select g.*,h.run_id,h.detail,h.outcome,b.baseline,m.attempts,m.successes,m.streak,
 coalesce(h.outcome='failed' or h.observed<now()-interval '30 hours',true) issue,
 case when h.detail in ('HTTP 404','HTTP 410','Publication moved or missing') then 'Locate replacement'
 when h.detail in ('TLS connection failed','Redirect limit','Unapproved address') then 'Check destination and trust'
 when h.detail in ('HTTP 202','HTTP 403','HTTP 418','HTTP 429') then 'Check manually with publisher'
 when h.outcome='failed' then 'Inspect response'
 when h.observed is null or h.observed<now()-interval '30 hours' then 'Check schedule'
 else 'Current' end remedy
 from authority_enrolment_private.watch_groups g
 left join lateral (select * from authority_enrolment_private.watch_log l where
  (l.jurisdiction,l.source_id,l.version)=(g.jurisdiction,g.source_id,g.version) order by run_id desc limit 1) h on true
 left join lateral (select run_id baseline from authority_enrolment_private.watch_log l where
  (l.jurisdiction,l.source_id,l.version)=(g.jurisdiction,g.source_id,g.version) and outcome<>'failed' order by run_id desc limit 1) b on true
 cross join lateral (select count(*) attempts,count(*) filter(where outcome<>'failed') successes,
  count(*) filter(where run_id>coalesce(b.baseline,0)) streak from
  (select l.run_id,l.outcome from authority_enrolment_private.watch_log l where
   (l.jurisdiction,l.source_id,l.version)=(g.jurisdiction,g.source_id,g.version) order by run_id desc limit 10) recent) m;
revoke all on authority_enrolment_private.source_health from public,anon,authenticated,service_role;

create function authority_enrolment_private.recovery_report(org uuid) returns jsonb
 language sql stable set search_path=authority_enrolment_private,pg_catalog as $$
 with health as materialized (
  select s.*,s.status='reference' and not s.issue and not exists(
   select from watch_log l left join watch_reviews r on r.authority_id=org and r.run_id=l.run_id
    and (r.jurisdiction,r.source_id,r.version)=(l.jurisdiction,l.source_id,l.version)
   where (l.jurisdiction,l.source_id,l.version)=(s.jurisdiction,s.source_id,s.version)
    and l.outcome='changed' and r.resolution is distinct from 'dismiss') eligible,
   (select max(l.run_id) from watch_log l where (l.jurisdiction,l.source_id,l.version)=(s.jurisdiction,s.source_id,s.version)
    and l.outcome in ('baseline','changed')) revision
  from source_health s
 )
 select coalesce(jsonb_agg(jsonb_build_object(
 'source',s.source_id,'version',s.version,'run',coalesce(s.run_id,0),'remedy',s.remedy,
 'attempts',s.attempts,'successes',s.successes,'streak',s.streak,
 'urgent',s.issue and (s.streak>=3 or s.remedy in ('Locate replacement','Check schedule') or a.operation='escalate'),
 'seq',coalesce(a.id,0),'operation',a.operation,'reason',a.reason,'recorded',a.recorded,'alternate',a.alternate,
 'expiry',case when a.operation in ('manual','nominate','verify') then a.recorded+interval '30 days' end,
 'state',case when not s.issue then 'Current'
  when a.operation is null or a.operation='withdraw' then 'Open'
  when a.operation='escalate' then 'Escalated'
  when a.recorded<=now()-interval '30 days' or s.baseline is distinct from a.baseline then 'Recheck'
  when a.operation='manual' then 'Manually checked'
  when alt.eligible is not true or alt.revision is distinct from a.alternate_baseline then 'Recheck'
  when a.operation='nominate' then 'Awaiting second reviewer' else 'Verified fallback' end,
 'independent',a.actor<>auth.uid(),
 'options',coalesce((select jsonb_agg(jsonb_build_object('source',o.source_id,'run',o.run_id,'eligible',o.eligible,
 'lead',case when s.source_id='US-HI-FILING-KB' and o.source_id='US-HI-ASSURANCE-KB' then 'Revised department FAQ'
 when s.source_id in ('US-WI-FILING-KB','US-WI-KB') and o.source_id='US-WI-HOMER-KB' then 'PI-1206 portal · filing only' end)
 order by o.eligible desc,o.source_id) from health o where s.issue and o.jurisdiction=s.jurisdiction
 and o.source_id<>s.source_id and split_part(o.url,'#',1)<>split_part(s.url,'#',1) and o.status='reference'),'[]')
 ) order by s.jurisdiction,s.source_id),'[]')
 from health s left join lateral (select * from source_actions x where x.authority_id=org and
 (x.jurisdiction,x.source_id,x.version)=(s.jurisdiction,s.source_id,s.version) order by id desc limit 1) a on true
 left join health alt on alt.jurisdiction=s.jurisdiction and alt.source_id=a.alternate and alt.version=a.edition
$$;
revoke all on function authority_enrolment_private.recovery_report(uuid) from public,anon,authenticated,service_role;
create or replace function public.authority_surveillance(p_authority_id uuid,p_data jsonb) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare org uuid:=p_authority_id; region text; register int; item authority_enrolment_private.watch_log;
 reason text:=trim(p_data->>'reason'); decision text:=p_data->>'decision'; report jsonb;
 op text:=p_data->>'recovery'; row_data jsonb; candidate jsonb;
begin
 perform authority_enrolment_private.require_admin(org);
 if not exists(select from authority_enrolment_private.staff where authority_id=org and user_id=auth.uid() and active and is_registrar)
 then raise insufficient_privilege;end if;
 perform pg_advisory_xact_lock(hashtextextended('legislation:'||org::text,0));
 select jurisdiction into region from authority_enrolment_private.legislative_events
 where authority_id=org and operation in ('map','clear') order by seq desc limit 1;
 select coalesce(max(seq),0) into register from authority_enrolment_private.legislative_events where authority_id=org;
 if p_data ? 'recovery' then
  if decision is not null or op is null or op not in ('manual','nominate','verify','escalate','withdraw')
    or p_data->>'register' is distinct from register::text or jsonb_typeof(p_data->'reason') is distinct from 'string'
    or length(trim(regexp_replace(reason,'[[:space:]]+',' ','g'))) not between 12 and 800
    then raise invalid_parameter_value;end if;
  lock table authority_enrolment_private.watch_log in share mode;
  select x into row_data from jsonb_array_elements(authority_enrolment_private.recovery_report(org)) x
   join authority_enrolment_private.watch_groups g on g.jurisdiction=region and g.source_id=x->>'source'
   where x->>'source'=p_data->>'source' and x->>'version'=p_data->>'version' and x->>'run'=p_data->>'run'
    and x->>'seq'=p_data->>'seq' and x->>'state'<>'Current';
  if not found then raise insufficient_privilege;end if;
  if op in ('nominate','verify') then
   select x into candidate from jsonb_array_elements(row_data->'options') x
    where x->>'source'=p_data->>'alternate' and x->>'run'=p_data->>'checked' and x->>'eligible'='true';
   if not found or (op='verify' and (row_data->>'state'<>'Awaiting second reviewer'
    or row_data->>'independent' is distinct from 'true' or row_data->>'alternate' is distinct from candidate->>'source'))
    then raise insufficient_privilege;end if;
  end if;
  insert into authority_enrolment_private.source_actions(authority_id,jurisdiction,source_id,version,run_id,actor,
   operation,reason,alternate,edition,checked_run,baseline,alternate_baseline)
  select org,region,s.source_id,s.version,s.run_id,auth.uid(),op,reason,a.source_id,a.version,a.run_id,s.baseline,
   (select max(l.run_id) from authority_enrolment_private.watch_log l where l.jurisdiction=region and l.source_id=a.source_id
    and l.version=a.version and l.outcome in ('baseline','changed'))
  from authority_enrolment_private.source_health s left join authority_enrolment_private.source_health a
   on a.jurisdiction=region and a.source_id=candidate->>'source'
  where s.jurisdiction=region and s.source_id=row_data->>'source';
 end if;
 if decision is not null then
  if decision not in ('escalate','dismiss') or coalesce(length(reason),0) not between 8 and 800
   or p_data->>'register' is distinct from register::text then raise invalid_parameter_value;end if;
  select h.* into item from authority_enrolment_private.watch_log h
  join authority_enrolment_private.watch_sources s using(jurisdiction,source_id,version)
  where h.jurisdiction=region and h.run_id=(p_data->>'run')::bigint and h.source_id=p_data->>'source'
   and h.outcome='changed' and s.status<>'retired';
  if not found then raise insufficient_privilege;end if;
  insert into authority_enrolment_private.watch_reviews values(org,item.run_id,region,item.source_id,item.version,auth.uid(),default,decision,reason);
  if decision='escalate' and exists(select from authority_enrolment_private.framework_sources
   where jurisdiction=region and source_id=item.source_id and version=item.version) then
   perform public.authority_legislative_change(org,register,'flag',region,item.source_id,item.version);
   register:=register+1;
  end if;
 end if;
 with current_sources as (
  select s.*,h.observed,h.outcome,h.detail,
   (select max(observed) from authority_enrolment_private.watch_log where jurisdiction=s.jurisdiction and source_id=s.source_id
      and version=s.version and outcome<>'failed') last_success
  from authority_enrolment_private.watch_sources s left join lateral
   (select observed,outcome,detail from authority_enrolment_private.watch_log where jurisdiction=s.jurisdiction
     and source_id=s.source_id and version=s.version order by run_id desc limit 1) h on true where s.status<>'retired'
 ), signals as (
  select h.run_id,h.jurisdiction,h.source_id,h.version,h.observed,h.priority,h.detail,h.previous_excerpt,h.revised_excerpt,
   r.resolution,r.rationale,r.recorded
  from authority_enrolment_private.watch_log h join current_sources s using(jurisdiction,source_id,version)
  left join authority_enrolment_private.watch_reviews r on r.authority_id=org and r.run_id=h.run_id and r.jurisdiction=h.jurisdiction
   and r.source_id=h.source_id and r.version=h.version
  where h.outcome='changed' and (h.jurisdiction=region or h.observed>now()-interval '30 days')
 )
 select jsonb_build_object('region',region,'register',register,'sources',
  (select coalesce(jsonb_agg(to_jsonb(c)||jsonb_build_object('stale',last_success is null or last_success<now()-interval '30 hours')
    order by jurisdiction,source_id),'[]') from current_sources c),
  'signals',(select coalesce(jsonb_agg(to_jsonb(t) order by observed desc),'[]') from signals t
    where resolution is null or recorded>now()-interval '30 days')) into report;
 return report||jsonb_build_object('recovery',authority_enrolment_private.recovery_report(org));
end $$;
revoke all on function public.authority_surveillance(uuid,jsonb) from public,anon,service_role;
grant execute on function public.authority_surveillance(uuid,jsonb) to authenticated;
