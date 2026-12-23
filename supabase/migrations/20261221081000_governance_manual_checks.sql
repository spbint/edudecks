-- Manual checks expire after 30 days or on the first new content baseline.
alter table authority_enrolment_private.knowledge_reviews drop constraint knowledge_reviews_finding_check;
alter table authority_enrolment_private.knowledge_reviews add constraint knowledge_reviews_finding_check
 check(finding in ('manual','checked','question'));
create or replace function authority_enrolment_private.coverage(org uuid) returns jsonb language sql stable set search_path='' as $$
 with latest as (select distinct on(jurisdiction) * from authority_enrolment_private.knowledge_editions order by jurisdiction,edition desc),
 base as (
 select j.country,j.name,j.kind,k.*,s.url,s.kind as source_kind,s.status,
 exists(select from authority_enrolment_private.framework_sources f join authority_enrolment_private.rule_packs p
  on p.profile=f.jurisdiction and p.revision=f.revision where f.jurisdiction=j.code and p.revision=1
  and (now() at time zone p.zone)::date between p.valid_from and p.valid_until) preview,
 h.observed,h.outcome,h.detail,change.run_id as baseline,r.finding,r.reason,r.recorded,r.source_run,coalesce(r.seq,0) as seq,
 case when w.version is distinct from k.version or w.status='retired' then 'Replaced'
  when h.observed is null then 'Pending'
  when h.outcome='failed' then 'Failed'
  when h.observed<now()-interval '30 hours' then 'Stale'
  else 'Current' end health
 from latest k join authority_enrolment_private.jurisdictions j on j.code=k.jurisdiction
 join authority_enrolment_private.legal_sources s using(jurisdiction,source_id,version)
 left join authority_enrolment_private.watch_sources w on w.jurisdiction=k.jurisdiction and w.source_id=k.source_id
 left join lateral (select observed,outcome,detail from authority_enrolment_private.watch_log
  where jurisdiction=k.jurisdiction and source_id=k.source_id and version=k.version order by run_id desc limit 1) h on true
 left join lateral (select run_id from authority_enrolment_private.watch_log
  where jurisdiction=k.jurisdiction and source_id=k.source_id and version=k.version and outcome in ('baseline','changed')
  order by run_id desc limit 1) change on true
 left join lateral (select seq,finding,reason,recorded,source_run from authority_enrolment_private.knowledge_reviews
  where authority_id=org and jurisdiction=k.jurisdiction and edition=k.edition order by seq desc limit 1) r on true
 )
 select jsonb_agg(to_jsonb(b)||jsonb_build_object('confidence',case
 when finding='question' then 'Question raised'
 when finding='manual' and health<>'Replaced' and source_run is not distinct from baseline
  and recorded>now()-interval '30 days' and current_date<revisit then 'Manually checked'
 when finding='manual' and source_run is distinct from baseline then 'Recheck edit'
 when finding='manual' then 'Review due'
 when health<>'Current' then 'Manual check'
 when current_date>=revisit or (recorded is not null and recorded<now()-interval '90 days') then 'Review due'
 when finding='checked' and baseline=source_run then 'Registrar checked'
 when outcome='changed' or (source_run is not null and baseline<>source_run) then 'Recheck edit'
 else 'Research only' end) order by country,name) from base b
$$;
revoke all on function authority_enrolment_private.coverage(uuid) from public,anon,authenticated,service_role;

create or replace function public.authority_knowledge(p_authority_id uuid,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare org uuid:=p_authority_id; entry jsonb; decision text:=p_data->>'finding'; reason_text text:=trim(p_data->>'reason');
begin
 perform authority_enrolment_private.require_admin(org);
 if not exists(select from authority_enrolment_private.staff where authority_id=org and user_id=auth.uid() and active and is_registrar)
 then raise insufficient_privilege;end if;
 if decision is not null then
  if decision not in ('question','checked','manual') or coalesce(length(reason_text),0) not between 8 and 800 then raise invalid_parameter_value;end if;
  perform pg_advisory_xact_lock(hashtextextended('knowledge:'||org::text,0));
  select v into entry from jsonb_array_elements(authority_enrolment_private.coverage(org)) v
   where v->>'jurisdiction'=p_data->>'jurisdiction';
  if not found or entry->'seq' is distinct from p_data->'seq' or entry->'edition' is distinct from p_data->'edition'
   or entry->'baseline' is distinct from p_data->'baseline'
   or (decision='manual' and (entry->>'health' in ('Replaced','Current') or length(reason_text)<24 or current_date>=(entry->>'revisit')::date))
   or (decision='checked' and (entry->>'health'<>'Current' or current_date>=(entry->>'revisit')::date))
  then raise exception using errcode='PT409',message='Refresh the source and review status';end if;
  insert into authority_enrolment_private.knowledge_reviews values(org,entry->>'jurisdiction',(entry->>'edition')::int,
   (entry->>'seq')::int+1,auth.uid(),default,decision,reason_text,(entry->>'baseline')::bigint);
 end if;
 return authority_enrolment_private.coverage(org);
end $$;
revoke all on function public.authority_knowledge(uuid,jsonb) from public,anon,service_role;
grant execute on function public.authority_knowledge(uuid,jsonb) to authenticated;
