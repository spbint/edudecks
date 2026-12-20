-- One-use dispatch receipts authorize a fixed public-source sweep. No accounts or case data enter the worker.
create table authority_enrolment_private.watch_runs(
 id bigint generated always as identity primary key, issued timestamptz not null default now(),
 receipt bytea unique not null, claimed timestamptz
);
create table authority_enrolment_private.watch_log(
 run_id bigint references authority_enrolment_private.watch_runs, jurisdiction text, source_id text, version int,
 observed timestamptz not null default now(), outcome text not null check(outcome in ('baseline','changed','unchanged','failed')),
 fingerprint text, sample text, priority text, detail text, previous_excerpt text, revised_excerpt text,
 primary key(run_id,jurisdiction,source_id,version),
 foreign key(jurisdiction,source_id,version) references authority_enrolment_private.legal_sources
);
create index watch_lookup on authority_enrolment_private.watch_log(jurisdiction,source_id,version,run_id desc);
create table authority_enrolment_private.watch_reviews(
 authority_id uuid references authority_enrolment_private.organisations, run_id bigint, jurisdiction text, source_id text, version int,
 actor uuid not null, recorded timestamptz not null default now(), resolution text not null check(resolution in ('escalate','dismiss')),
 rationale text not null, primary key(authority_id,run_id,jurisdiction,source_id,version),
 foreign key(run_id,jurisdiction,source_id,version) references authority_enrolment_private.watch_log
);
alter table authority_enrolment_private.watch_runs enable row level security;
alter table authority_enrolment_private.watch_log enable row level security;
alter table authority_enrolment_private.watch_reviews enable row level security;
revoke all on authority_enrolment_private.watch_runs,authority_enrolment_private.watch_log,authority_enrolment_private.watch_reviews
 from public,anon,authenticated,service_role;
create trigger watch_audit before update or delete or truncate on authority_enrolment_private.watch_log
 for each statement execute function authority_enrolment_private.reject_evidence_change();
create trigger review_audit before update or delete or truncate on authority_enrolment_private.watch_reviews
 for each statement execute function authority_enrolment_private.reject_evidence_change();

create view authority_enrolment_private.watch_sources with (security_invoker=true) as
 select distinct on (jurisdiction,source_id) jurisdiction,source_id,version,url,title,status,kind
 from authority_enrolment_private.legal_sources order by jurisdiction,source_id,version desc;
revoke all on authority_enrolment_private.watch_sources from public,anon,authenticated,service_role;

create function public.authority_watch_claim(p_ticket uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare job bigint;
begin
 update authority_enrolment_private.watch_runs set claimed=now()
 where receipt=sha256(uuid_send(p_ticket)) and claimed is null and issued>now()-interval '2 minutes'
 returning id into job;
 if not found then raise insufficient_privilege;end if;
 return jsonb_build_object('run',job,'sources',(select jsonb_agg(to_jsonb(s)||jsonb_build_object(
  'prior',h.fingerprint,'sample',h.sample) order by s.source_id)
  from authority_enrolment_private.watch_sources s
  left join lateral (select fingerprint,sample from authority_enrolment_private.watch_log
   where jurisdiction=s.jurisdiction and source_id=s.source_id and version=s.version and sample is not null
   order by run_id desc limit 1) h on true where s.status<>'retired'));
end $$;

create function public.authority_watch_record(p_run bigint,p_rows jsonb) returns int language plpgsql security definer set search_path='' as $$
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
 join authority_enrolment_private.watch_sources s using(jurisdiction,source_id,version)
 left join lateral (select fingerprint from authority_enrolment_private.watch_log
  where jurisdiction=s.jurisdiction and source_id=s.source_id and version=s.version and sample is not null
  order by run_id desc limit 1) h on true
 where s.status<>'retired' and (r.digest is null and r.body is null or
 (r.digest ~ '^[a-f0-9]{64}$' and length(r.body) between 1 and 150000));
 get diagnostics saved=row_count;
 return saved;
end $$;
revoke all on function public.authority_watch_claim(uuid),public.authority_watch_record(bigint,jsonb) from public,anon,authenticated;
grant execute on function public.authority_watch_claim(uuid),public.authority_watch_record(bigint,jsonb) to service_role;

-- Raw source excerpts are global public information. Each authority has a separate review trail.
create function public.authority_surveillance(p_authority_id uuid,p_data jsonb) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare org uuid:=p_authority_id; region text; register int; item authority_enrolment_private.watch_log;
 reason text:=trim(p_data->>'reason'); decision text:=p_data->>'decision'; report jsonb;
begin
 perform authority_enrolment_private.require_admin(org);
 if not exists(select from authority_enrolment_private.staff where authority_id=org and user_id=auth.uid() and active and is_registrar)
 then raise insufficient_privilege;end if;
 perform pg_advisory_xact_lock(hashtextextended('legislation:'||org::text,0));
 select jurisdiction into region from authority_enrolment_private.legislative_events
 where authority_id=org and operation in ('map','clear') order by seq desc limit 1;
 select coalesce(max(seq),0) into register from authority_enrolment_private.legislative_events where authority_id=org;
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
 return report;
end $$;
revoke all on function public.authority_surveillance(uuid,jsonb) from public,anon,service_role;
grant execute on function public.authority_surveillance(uuid,jsonb) to authenticated;
