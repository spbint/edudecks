-- 4.8P.6. Registrar-only assertions remain advisory. The existing authenticated
-- authority_knowledge RPC supplies the actor and verifies authority, MFA and role.
create table authority_enrolment_private.provision_attestations(
 event bigint generated always as identity primary key,
 authority_id uuid not null references authority_enrolment_private.organisations(id),
 region text not null references authority_enrolment_private.jurisdictions(code),
 rule_id text not null, actor uuid not null, recorded timestamptz not null default now(),
 basis text not null, entry jsonb not null
);
create index provision_history on authority_enrolment_private.provision_attestations(authority_id,region,rule_id,event desc);
alter table authority_enrolment_private.provision_attestations enable row level security;
revoke all on authority_enrolment_private.provision_attestations from public,anon,authenticated,service_role;
create trigger immutable_provision before update or delete or truncate on authority_enrolment_private.provision_attestations
for each statement execute function authority_enrolment_private.reject_evidence_change();

create or replace function authority_enrolment_private.regulatory_register(org uuid) returns jsonb
language sql stable set search_path='' as $$
 with library as materialized (
  select b,b->>'jurisdiction' region from jsonb_array_elements(authority_enrolment_private.coverage(org)) b
 ), packs as materialized (
  select l.*,q.focus,
    (select jsonb_build_object('asOf','2026-12-21','rule',ev.id,'label',r->>'label','finding',case when d.finding='Gap' then 'Verify' else d.finding end,
     'source',d.source_id,'locator',coalesce(v.finding->>'cite',ev.cite),'analysis',coalesce(v.finding->>'summary',ev.note),'supplement',d.supplement,'evidence',to_jsonb(ev)||jsonb_build_object(
       'provisions',v.entries,'recheck',v.finding,'locators',ev.locators||
       coalesce((select jsonb_object_agg(key,value->>'cite') from jsonb_each(v.entries)),'{}'::jsonb)),
     'windows',(select count(*) from jsonb_array_elements(p.rules) e where e ? 'window'),
     'applicable',(select count(*) from jsonb_array_elements(p.rules) e where e->>'mode' in ('required','prohibited')))
     from authority_enrolment_private.statutory_checks() d
     join authority_enrolment_private.legislative_points() ev on ev.region=d.region and ev.id=case when d.region='US-NC' then 'closure' else d.rule_id end and ev.prior=d.finding
     join authority_enrolment_private.provision_review() v on v.region=ev.region
     join authority_enrolment_private.framework_sources f on f.jurisdiction=d.region and f.source_id=d.source_id
     cross join lateral jsonb_array_elements(p.rules) r
     where d.region=l.region and f.revision=p.revision and r->>'id'=ev.id) checkpoint,p.revision,p.rules,p.zone,p.valid_from,p.valid_until,
    (now() at time zone coalesce(p.zone,'UTC'))::date day_at,
    authority_enrolment_private.config_options(p.rules) opts,
    authority_enrolment_private.config_baseline(org,l.region,p.revision) config
  from library l left join authority_enrolment_private.review_focus() q using(region)
  left join authority_enrolment_private.preview_packs p on p.profile=l.region and p.revision=1
 ), sources as (
 select p.region, s->>'source_id' id, (s->>'version')::int version,s->>'title' title,s->>'url' url,
 s->>'status' role,s->>'review_state' state,s->>'effective_from' starts,s->>'effective_to' ends,
 s->>'review_due' due, h.observed,h.detail,h.outcome, base.run_id anchor,
 case when h.observed is null then 'Pending' when h.outcome='failed' then 'Failed'
   when h.observed<now()-interval '30 hours' then 'Stale' else 'Current' end health,
 exists(select from authority_enrolment_private.watch_log w
   where w.jurisdiction=p.region and w.source_id=s->>'source_id' and w.version=(s->>'version')::int and w.outcome='changed'
   and not exists(select from authority_enrolment_private.watch_reviews v where v.authority_id=org and v.run_id=w.run_id
    and v.jurisdiction=w.jurisdiction and v.source_id=w.source_id and v.version=w.version)) changed
 from packs p cross join lateral jsonb_array_elements(authority_enrolment_private.source_context(org,p.region,p.revision,p.day_at)) s
 left join lateral (select * from authority_enrolment_private.watch_log
   where jurisdiction=p.region and source_id=s->>'source_id' and version=(s->>'version')::int order by run_id desc limit 1) h on true
 left join lateral (select run_id from authority_enrolment_private.watch_log
   where jurisdiction=p.region and source_id=s->>'source_id' and version=(s->>'version')::int and outcome in ('changed','baseline')
   order by run_id desc limit 1) base on true
 ), summary as (
 select region,jsonb_agg(to_jsonb(s)-'region' order by id) refs,
 jsonb_agg(jsonb_build_array(id,version,anchor,state,changed,health) order by id) versions,
 count(*) filter(where health<>'Current') failures,
 count(*) filter(where role='reference' and starts is null) undated,
 bool_or(changed or state in ('expired','retired','due','flagged','amended','future') or due::date<=current_date) stale,
 count(*) filter(where role='reference') cited
 from sources s group by region
 ), stats as (
 select p.region,count(*) total,count(*) filter(where r->>'mode'='local') discretionary,
 count(*) filter(where r ? 'when') conditional,count(*) filter(where r ? 'choices') alternatives,
 count(*) filter(where r->>'mode'='safeguard') protections,
 count(*) filter(where authority_enrolment_private.baseline_rule(p.region,r,false)->>'topic'='unclassified') unmapped,
 count(*) filter(where (p.opts ? (r->>'id')) is distinct from (r->>'mode'='local')
   or (r->>'mode'='local' and r->>'owner' not in ('officer','registrar','authority'))
   or (r->>'mode'<>'local' and (p.config->'settings') ? (r->>'id'))) violations
 from packs p cross join lateral jsonb_array_elements(p.rules) r group by p.region
 ), checks as materialized (
 select p.*,s.refs,s.failures,s.undated,t.total,t.conditional,t.discretionary,t.alternatives,t.unmapped,t.violations,
 array_remove(array[
 case when p.checkpoint is null then 'Missing statutory checkpoint'
  when p.checkpoint->>'finding'='Gap' then 'Statutory coverage gap'
  when p.checkpoint->>'finding'='Verify' then 'Verify applicable text and scope' end,
 case when p.focus is null or p.rules is null or coalesce(t.protections,0)=0 or coalesce(s.cited,0)=0
    or p.day_at not between p.valid_from and p.valid_until then 'Missing or inactive framework' end,
 case when t.violations>0 or t.unmapped>0 then 'Rule classification or permissions' end,
 case when (case p.region
   when 'AU-TAS' then not (p.rules @> '[{"id": "renewal"}, {"id": "entry"}, {"id": "program"}, {"id": "hep_needs"}, {"id": "hep_research"}, {"id": "hep_pedagogy"}, {"id": "hep_wellbeing"}, {"id": "hep_relationships"}, {"id": "hep_literacy"}, {"id": "hep_numeracy"}, {"id": "hep_breadth"}, {"id": "hep_future"}, {"id": "hep_evaluation"}, {"id": "summary_renew"}, {"id": "summary_return"}, {"id": "part"}, {"id": "interim"}, {"id": "visit"}, {"id": "assessment"}, {"id": "decision"}, {"id": "monitor"}, {"id": "response"}, {"id": "transition"}, {"id": "entry_consent"}, {"id": "hours"}]'::jsonb) or not (s.refs @> '[{"id": "AU-TAS-P1-STANDARDS-KB"}, {"id": "AU-TAS-P1-ACT-KB"}]'::jsonb)
   when 'AU-QLD' then not (p.rules @> '[{"id": "eligibility"}, {"id": "dual"}, {"id": "entry"}, {"id": "plan"}, {"id": "pending"}, {"id": "decision"}, {"id": "conditions"}, {"id": "temporary"}, {"id": "end"}, {"id": "no_report"}, {"id": "no_plan"}, {"id": "progress"}, {"id": "next_program"}, {"id": "final_report"}, {"id": "template"}, {"id": "final_template"}, {"id": "surrender"}, {"id": "address"}]'::jsonb) or not (s.refs @> '[{"id": "AU-QLD-P1-ACT-KB"}]'::jsonb)
   when 'AU-VIC' then not (p.rules @> '[{"id": "area"}, {"id": "review"}, {"id": "review_meeting"}, {"id": "year_start"}, {"id": "information"}, {"id": "review_notice"}, {"id": "entry"}, {"id": "orders"}, {"id": "plan"}, {"id": "areas"}, {"id": "exemption"}, {"id": "wait"}, {"id": "extra"}, {"id": "decision"}, {"id": "delivery"}, {"id": "annual"}, {"id": "change"}, {"id": "stop"}, {"id": "prescribe"}]'::jsonb) or not (s.refs @> '[{"id": "AU-VIC-P1-ENTRY-KB"}, {"id": "AU-VIC-P1-REGS-KB"}]'::jsonb)
   when 'US-TX' then not (p.rules @> '[{"id": "agency"}, {"id": "planning"}, {"id": "samples"}, {"id": "genuine"}, {"id": "reading"}, {"id": "spelling"}, {"id": "grammar"}, {"id": "math"}, {"id": "citizenship"}, {"id": "withdraw"}, {"id": "release"}, {"id": "inspection"}, {"id": "assurance"}, {"id": "annual"}, {"id": "placement"}, {"id": "transfer"}]'::jsonb) or not (s.refs @> '[{"id": "US-TX-P1-DISTRICT-KB"}]'::jsonb)
   else false end) then 'Incomplete rule coverage' end,
 case when s.stale then 'Source change or date review' end,
 case when p.b->>'confidence' in ('Question raised','Review due','Recheck edit') or (p.b->>'revisit')::date<=current_date then 'Research review due' end,
 case when p.region='US-CT' and p.day_at>=date '2027-07-01' then 'Verify Connecticut transition' end
 ],null) base_holds,
 encode(sha256(convert_to(jsonb_build_array(p.region,p.revision,p.rules,p.focus,p.checkpoint,p.config,
 p.b->'edition',p.b->'seq',p.b->'confidence',s.versions,
 (select max(seq) from authority_enrolment_private.change_events where authority_id=org and profile=p.region),
 case when p.region='US-CT' then array[p.day_at>=date '2027-07-01',p.day_at>=date '2028-07-01'] end)::text,'UTF8')),'hex') basis
 from packs p left join summary s using(region) left join stats t using(region)
 ), files as materialized (
 select c.*,v.documents,v.contributed,v.earliest,
 encode(sha256(convert_to(jsonb_build_array('4.8P.6',c.basis,v.versions)::text,'UTF8')),'hex') stamp,
 case when v.ready=c.total-1 and v.ready>0 then array_remove(c.base_holds,'Verify applicable text and scope')
 else c.base_holds||array['Complete source, commencement and exception checks'] end holds,
 v.ready
 from checks c cross join lateral (
  select jsonb_object_agg(i.id,jsonb_build_object('label',i.rule->>'label','mode',i.rule->>'mode',
   'basis',i.rule->>'basis','policy',i.policy,'ready',coalesce(i.ok,false),'entry',i.entry,'recorded',i.recorded,
   'current',coalesce(i.linked,false),'mine',i.actor=auth.uid())) documents,
   count(*) filter(where i.ok) ready,min(i.recorded) earliest,
   bool_or(i.actor=auth.uid()) contributed,
   jsonb_agg(jsonb_build_array(i.id,i.event,coalesce(i.ok,false)) order by i.id) versions
  from (
   select r rule,r->>'id' id,t.entry,t.actor,t.recorded,t.event,t.basis=c.basis linked,
    (r->>'mode'='local' or coalesce(c.checkpoint#>>array['evidence','provisions',r->>'id','kind']='Product or local choice',false)) policy,
    t.basis=c.basis and t.recorded>now()-case when c.failures>0 then interval '30 days' else interval '90 days' end
    and (t.entry->>'kind'='policy' or ((t.entry->>'starts')::date<=c.day_at and
      ((t.entry->>'ends') is null or (t.entry->>'ends')::date>=c.day_at))) ok
   from jsonb_array_elements(c.rules) r left join lateral (
    select * from authority_enrolment_private.provision_attestations e where e.authority_id=org and e.region=c.region
    and e.rule_id=r->>'id' order by event desc limit 1
   ) t on true where r->>'mode'<>'safeguard'
  ) i
 ) v
 ), audited as (
 select c.*,a.seq,a.decision,a.note,a.recorded,a.reviewer,
 coalesce(a.stamp=c.stamp and coalesce((a.evidence->>'first_at')::timestamptz,a.recorded)>now()-case when c.failures>0 then interval '30 days' else interval '90 days' end,false) fresh,
 case when a.decision='confirm' then a.evidence->'prior' end prior
 from files c left join lateral (select * from authority_enrolment_private.regulatory_reviews
 where authority_id=org and region=c.region order by seq desc limit 1) a on true
 )
 select coalesce(jsonb_agg(b||jsonb_build_object('audit',jsonb_build_object(
 'milestones',case when region='US-CT' then jsonb_build_array(
  jsonb_build_object('date','2027-07-01','label','PA 26-37 §1 · Public school withdrawal','active',day_at>=date '2027-07-01'),
  jsonb_build_object('date','2028-07-01','label','PA 26-37 §1 · Covered annual intent forms','active',day_at>=date '2028-07-01'))
  when b->>'commencement' is not null then jsonb_build_array(jsonb_build_object('date',b->>'commencement',
   'label','Research edition transition','active',day_at>=(b->>'commencement')::date)) else '[]'::jsonb end,
 'checkpoint',checkpoint,'dossier',documents,'basis',basis,'ready',ready,'contributed',coalesce(contributed,false),
 'signed',coalesce(fresh and decision='confirm' and cardinality(holds)=0,false),
 'firstSigned',case when decision='confirm' then (select prev.recorded from authority_enrolment_private.regulatory_reviews prev where prev.authority_id=org and prev.region=audited.region and prev.seq=audited.seq-1) end,'enforceable',false,'focus',focus,'revision',revision,'refs',coalesce(refs,'[]'),'failures',coalesce(failures,0),
 'undated',undated,'total',total,'local',discretionary,'conditional',conditional,'alternatives',alternatives,
 'unmapped',unmapped,'violations',violations,'holds',holds,'stamp',stamp,'seq',coalesce(seq,0),'decision',decision,
 'note',note,'prior',prior,'recorded',recorded,'fresh',fresh,'own',coalesce(reviewer=auth.uid(),false),
 'stage',case when cardinality(holds)>0 or decision='gap' then 'Investigate'
  when not fresh and seq is not null then 'Recheck'
  when decision='review' then 'Second review'
  when decision='confirm' then 'Peer reviewed'
  when failures>0 then 'Manual review' else 'Review due' end
 )) order by b->>'country',b->>'name'),'[]') from audited
$$;

CREATE OR REPLACE FUNCTION authority_enrolment_private.record_regulatory(org uuid, actor uuid, data jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare region_id text:=data->>'region'; a jsonb; d text:=data->>'decision'; note_text text:=btrim(data->>'note'); n int; e jsonb:=data->'entry'; k text; field text;
begin
 if jsonb_typeof(data) is distinct from 'object' or actor is null or d is null or d not in ('review','confirm','gap','attest')
 or data-array['region','decision','note','stamp','seq','checks','entry']<>'{}'
 or jsonb_typeof(data->'note') is distinct from 'string' or length(btrim(regexp_replace(note_text,'[[:space:]]+',' ','g'))) not between 24 and 1200
 or length(note_text)>1200 then raise invalid_parameter_value;end if;
 perform pg_advisory_xact_lock(hashtextextended('knowledge:'||org::text,0));
 select x->'audit' into a from jsonb_array_elements(authority_enrolment_private.regulatory_register(org)) x
 where x->>'jurisdiction'=region_id;
 if not found or a->'stamp' is distinct from data->'stamp' or a->'seq' is distinct from data->'seq'
 then raise exception using errcode='PT409',message='The assurance record changed. Refresh.';end if;
 n:=(a->>'seq')::int;
 if d='attest' then
  if jsonb_typeof(e) is distinct from 'object' or octet_length(e::text)>6000 or
   e-array['id','kind','url','citation','edition','starts','ends','dateProof','exceptions','read']<>'{}' or
   jsonb_typeof(e->'id') is distinct from 'string' or not (a->'dossier' ? (e->>'id')) or
   e->'read' is distinct from 'true'::jsonb or coalesce(e->>'kind','') not in ('primary','guidance','policy')
   then raise invalid_parameter_value;end if;
  k:=e->>'id';
  foreach field in array array['citation','edition','dateProof','exceptions'] loop
   if jsonb_typeof(e->field) is distinct from 'string' or
    length(btrim(regexp_replace(e->>field,'[[:space:]]+',' ','g'))) not between
    (case when field in ('dateProof','exceptions') then 16 else 4 end) and 800
   then raise invalid_parameter_value;end if;
  end loop;
  if e->>'kind'='policy' then
   if (a#>>array['dossier',k,'policy']) is distinct from 'true' or e ?| array['starts','ends','url'] then raise insufficient_privilege;end if;
  else
   if jsonb_typeof(e->'url') is distinct from 'string' or length(e->>'url')>1200 or
    e->>'url' !~ '^https://[a-zA-Z0-9.-]+[.][a-zA-Z]{2,}/[^[:space:]]*$'
 or
    (e->>'kind'='guidance' and coalesce(a#>>array['checkpoint','evidence','provisions',k,'kind'],'')<>'Guidance')
    or not (e ? 'starts') then raise invalid_parameter_value;end if;
   foreach field in array array['starts','ends'] loop
    if e ? field and (jsonb_typeof(e->field) is distinct from 'string' or e->>field !~ '^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$'
     or not isfinite((e->>field)::date)) then raise invalid_parameter_value;end if;
   end loop;
   if (e->>'ends')::date<(e->>'starts')::date then raise invalid_parameter_value;end if;
  end if;
  insert into authority_enrolment_private.provision_attestations(authority_id,region,rule_id,actor,basis,entry)
  values(org,region_id,k,actor,a->>'basis',e||jsonb_build_object('scope',note_text));
  return;
 end if;
 if data ? 'entry' then raise invalid_parameter_value;end if;
 if d<>'gap' and (a->'holds'<>'[]' or data->'checks' is distinct from
 '{"sources":true,"dates":true,"scope":true,"exceptions":true,"controls":true}'::jsonb)
 then raise insufficient_privilege;end if;
 if d='confirm' and (exists(
  select 1 from (select distinct on (rule_id) pa.actor from authority_enrolment_private.provision_attestations pa
    where authority_id=org and region=region_id order by rule_id,event desc) contributors where contributors.actor=$2
 ) or a->>'stage'<>'Second review' or exists(select from authority_enrolment_private.regulatory_reviews
  where authority_id=org and region=region_id and seq=n and reviewer=actor)) then raise insufficient_privilege;end if;
 if d='review' and a->>'stage'='Second review' then raise insufficient_privilege;end if;
 insert into authority_enrolment_private.regulatory_reviews(authority_id,region,seq,reviewer,decision,note,evidence,stamp)
 values(org,region_id,n+1,actor,d,note_text,jsonb_build_object('checks',case when d<>'gap' then data->'checks' end,
  'dossier',a->'dossier','refs',a->'refs','first_at',case when d='confirm' then a->'recorded' end,'revision',a->'revision','milestones',a->'milestones','holds',a->'holds','prior',case when d='confirm' then a->'note' end),a->>'stamp');
end $function$
;
