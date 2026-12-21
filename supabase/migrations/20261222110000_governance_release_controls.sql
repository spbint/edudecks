-- Staging decisions only. Never change enforceability, family access or live packs.
create table authority_enrolment_private.release_decisions (
 authority_id uuid not null, region text not null, event int not null check(event>0),
 review_seq int not null, stamp text not null, revision int not null,
 actor uuid not null, operation text not null check(operation in ('stage','withdraw')),
 reason text not null check(length(reason) between 24 and 800),
 recorded timestamptz not null default clock_timestamp(),
 primary key(authority_id,region,event),
 foreign key(authority_id,region,review_seq) references authority_enrolment_private.regulatory_reviews
);
alter table authority_enrolment_private.release_decisions enable row level security;
revoke all on authority_enrolment_private.release_decisions from public,anon,authenticated,service_role;
create trigger release_ledger before update or delete or truncate on authority_enrolment_private.release_decisions
 for each statement execute function authority_enrolment_private.reject_evidence_change();

alter function authority_enrolment_private.regulatory_register(uuid) rename to regulatory_register_p12;
revoke all on function authority_enrolment_private.regulatory_register_p12(uuid) from public,anon,authenticated,service_role;

create function authority_enrolment_private.regulatory_register(org uuid) returns jsonb
language sql stable set search_path='' as $$
 with items as materialized (
  select item,ord,item->>'jurisdiction' j,item->'audit' a,item#>'{audit,checkpoint,currency}' cur
  from jsonb_array_elements(authority_enrolment_private.regulatory_register_p12(org)) with ordinality t(item,ord)
 ), checked as (
 select i.*,d.event,d.operation,d.recorded,d.reason,
  coalesce(d.operation='stage' and d.review_seq=(a->>'seq')::int and d.stamp=a->>'stamp'
    and d.revision=(a->>'revision')::int,false) same_review,
  case
   when j in ('US-AL','US-NY','US-WI') or cur->>'gapReview' like 'Open%' then 'Primary evidence outstanding'
   when cur->'manual' is distinct from '[]'::jsonb then 'Reconcile the manual source queue'
   when a->'holds' is distinct from '[]'::jsonb or a->>'decision'='gap'
     or a#>>'{checkpoint,finding}' not in ('Verify','Match') or a#>>'{checkpoint,finding}' is null
     then 'Resolve the framework holds'
   when a->'failures' is distinct from '0'::jsonb or coalesce(jsonb_array_length(a->'refs'),0)=0
     or exists(select from jsonb_array_elements(a->'refs') ref where ref->>'health' is distinct from 'Current'
       or ref->'changed' is distinct from 'false'::jsonb) then 'Refresh or reconcile monitored sources'
   when a->>'stage'='Second review' then 'Awaiting independent confirmation'
   when a->>'stage' is distinct from 'Peer reviewed' or a->'signed' is distinct from 'true'::jsonb
     or a->'fresh' is distinct from 'true'::jsonb or not exists(
      select from authority_enrolment_private.regulatory_reviews f
      join authority_enrolment_private.regulatory_reviews s on s.authority_id=f.authority_id and s.region=f.region and s.seq=f.seq+1
      join authority_enrolment_private.staff sf on sf.authority_id=org and sf.user_id=f.reviewer and sf.active and sf.is_registrar
      join authority_enrolment_private.staff ss on ss.authority_id=org and ss.user_id=s.reviewer and ss.active and ss.is_registrar
      where s.authority_id=org and s.region=j and s.seq=(a->>'seq')::int
       and f.decision='review' and s.decision='confirm' and s.reviewer<>f.reviewer
       and f.stamp=s.stamp and s.stamp=a->>'stamp'
       and not exists(select from authority_enrolment_private.provision_attestations p
         where p.authority_id=org and p.region=j and p.actor=s.reviewer and p.basis=a->>'basis')
     ) then 'Two current independent registrar reviews required'
  end blocker
 from items i left join lateral (select * from authority_enrolment_private.release_decisions
   where authority_id=org and region=i.j order by event desc limit 1) d on true
 )
 select coalesce(jsonb_agg(item||jsonb_build_object('release',jsonb_build_object(
  'state',case when blocker is not null then 'Quarantined' when same_review then 'Staged'
    when operation='withdraw' then 'Withdrawn' else 'Eligible' end,
  'blocker',blocker,'event',coalesce(event,0),'last',operation,'recorded',recorded,'reason',reason,
  'canStage',blocker is null and not same_review and a->'own'='true'::jsonb,
  'canWithdraw',coalesce(operation='stage',false)
 )) order by ord),'[]'::jsonb) from checked
$$;
revoke all on function authority_enrolment_private.regulatory_register(uuid) from public,anon,authenticated,service_role;

-- Keep the existing authenticated knowledge endpoint and its registrar/MFA checks.
create or replace function public.authority_knowledge(p_authority_id uuid,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare org uuid:=p_authority_id; entry jsonb; decision text:=p_data->>'finding'; reason_text text:=trim(p_data->>'reason');
 q jsonb:=p_data->'release'; a jsonb; gate jsonb; op text:=q->>'operation';
begin
 perform authority_enrolment_private.require_admin(org);
 if not exists(select from authority_enrolment_private.staff where authority_id=org and user_id=auth.uid() and active and is_registrar)
 then raise insufficient_privilege;end if;
 if p_data ? 'release' then
  if p_data-'release'<>'{}' or jsonb_typeof(q) is distinct from 'object'
   or q-array['operation','region','stamp','seq','event','revision','reason']<>'{}'
   or op is null or op not in ('stage','withdraw') or jsonb_typeof(q->'reason') is distinct from 'string'
   or length(btrim(regexp_replace(q->>'reason','[[:space:]]+',' ','g'))) not between 24 and 800
   or length(q->>'reason')>800 then raise invalid_parameter_value;end if;
  perform pg_advisory_xact_lock(hashtextextended('knowledge:'||org::text,0));
  select v->'audit',v->'release' into a,gate
  from jsonb_array_elements(authority_enrolment_private.regulatory_register(org)) v
  where v->'jurisdiction'=q->'region';
  if not found or gate->'event' is distinct from q->'event' or a->'seq' is distinct from q->'seq'
   or a->'stamp' is distinct from q->'stamp' or a->'revision' is distinct from q->'revision'
   then raise exception using errcode='PT409',message='Refresh the jurisdiction before deciding.';end if;
  if gate->(case when op='stage' then 'canStage' else 'canWithdraw' end) is distinct from 'true'::jsonb
   then raise insufficient_privilege;end if;
  insert into authority_enrolment_private.release_decisions
    (authority_id,region,event,review_seq,stamp,revision,actor,operation,reason)
   values(org,q->>'region',(gate->>'event')::int+1,(a->>'seq')::int,a->>'stamp',
    (a->>'revision')::int,auth.uid(),op,btrim(q->>'reason'));
 elsif p_data ? 'audit' then
  if p_data-'audit'<>'{}' then raise invalid_parameter_value;end if;
  perform authority_enrolment_private.record_regulatory(org,auth.uid(),p_data->'audit');
 elsif decision is not null then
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
 return authority_enrolment_private.regulatory_register(org);
end $$;
revoke all on function public.authority_knowledge(uuid,jsonb) from public,anon,service_role;
grant execute on function public.authority_knowledge(uuid,jsonb) to authenticated;

