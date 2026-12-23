-- Only a verified guardian can see candidate identifiers for this pairing.
-- Portfolio content is fetched separately as the caller through the existing RLS reader.
create function public.authority_evidence_context(p_id uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare
 org uuid; member jsonb; child uuid; pair_id uuid; file jsonb; guide jsonb; review jsonb;
 request_no integer; prior jsonb; day_at date:=(now() at time zone 'UTC')::date;
begin
 member:=public.authority_my_workspaces();
 if (member->>'staff_mfa_required')::boolean is distinct from false then raise insufficient_privilege;end if;
 select (l->>'authority_id')::uuid into org from jsonb_array_elements(member->'guardian_enrolments') l
 where l->>'id'=p_id::text and l->>'status'='active';
 if org is null then raise insufficient_privilege;end if;
 perform pg_advisory_xact_lock(hashtextextended('legislation:'||org::text,0));
 perform 1 from authority_enrolment_private.enrolments e where e.id=p_id and e.guardian_user_id=auth.uid()
  and e.authority_id=org and e.claimed_at is not null and e.closed_at is null for update;
 if not found or exists(select from authority_enrolment_private.tas_routes where enrolment_id=p_id)
  or authority_enrolment_private.live_reviewer(p_id) is distinct from 'guardian' then raise insufficient_privilege;end if;
 child:=(public.authority_review_learners(p_id)->0->>'id')::uuid;
 if child is null then return jsonb_build_object('linked',false);end if;
 pair_id:=(authority_enrolment_private.paired_child(p_id)->>'proposal')::uuid;
 if pair_id is null then raise insufficient_privilege;end if;
 review:=public.authority_review_read(p_id);
 if review->>'role' is distinct from 'guardian' then raise insufficient_privilege;end if;
 select value into strict file from jsonb_array_elements(public.authority_registration(null)->'items') where value->>'id'=p_id::text;
 guide:=authority_enrolment_private.family_guidance(p_id,(file->>'expiry')::date);
 select coalesce(max(revision),0) into request_no from authority_enrolment_private.review_events
 where enrolment_id=p_id and action='request';
 select coalesce(jsonb_agg(distinct x->>'id'),'[]') into prior from authority_enrolment_private.evidence_origins o
 cross join lateral jsonb_array_elements(o.sources) x
 where o.enrolment_id=p_id and o.pairing=pair_id and o.revision>request_no and x->>'kind'='portfolio';
 return jsonb_build_object('linked',true,'child',child,'prior',prior,'guide',guide,'today',day_at,
  'review',jsonb_build_object('id',p_id,'role','guardian','learner',review->'learner','authority',review->'authority',
   'version',review->'version','state',review->'state','events',(
    select coalesce(jsonb_agg(v order by (v->>'version')::int),'[]') from jsonb_array_elements(review->'events') v
    where (v->>'version')::int>=request_no)),
  'token',jsonb_build_object('id',p_id,'pair',pair_id,'version',review->'version','registration',file->'version',
   'day',day_at,'mapping',guide->'mapping','revision',guide->'revision','localDay',guide->'day',
   'pathway',(select max(seq) from authority_enrolment_private.pathway_events where enrolment_id=p_id)));
end $$;

-- No automatic submission. Compare the guardian's approved preview with current
-- enrolment, registration, mapping, review, and portfolio revisions under lock.
create function public.authority_share_evidence_map(p_id uuid,p_token jsonb,p_key uuid,p_sources jsonb,p_statement text,p_samples jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare context_row jsonb; candidates jsonb; source_row jsonb; child uuid; idx integer:=0;
begin
 if p_key is null or jsonb_typeof(p_sources) is distinct from 'array' or jsonb_typeof(p_samples) is distinct from 'array'
 or jsonb_array_length(p_sources) not between 1 and 4 or jsonb_array_length(p_samples)<>jsonb_array_length(p_sources)
 then raise invalid_parameter_value;end if;
 context_row:=public.authority_evidence_context(p_id);
 if context_row->>'linked' is distinct from 'true' or p_token is distinct from context_row->'token'
 or context_row#>>'{review,state}' not in ('waiting','asked') then raise exception using errcode='PT409';end if;
 child:=(context_row->>'child')::uuid;
 candidates:=public.authority_review_samples(p_id,child);
 for source_row in select value from jsonb_array_elements(p_sources) loop
  if not exists(select from jsonb_array_elements(candidates) c where source_row->>'id'='e'||(c->>'id')
    and source_row->>'updatedAt'=c->>'updated_at' and c->>'observed_on'=p_samples->idx->>'observed_on'
    and c->>'observed_on'<=context_row->>'today' and not ((context_row->'prior') ? (c->>'id')))
  then raise exception using errcode='PT409';end if;
  idx:=idx+1;
 end loop;
 return public.authority_review_share(p_id,(p_token->>'version')::int,p_key,child,p_sources,p_statement,p_samples,'[]'::jsonb);
end $$;
revoke all on function public.authority_evidence_context(uuid),public.authority_share_evidence_map(uuid,jsonb,uuid,jsonb,text,jsonb)
 from public,anon,authenticated,service_role;
grant execute on function public.authority_evidence_context(uuid),public.authority_share_evidence_map(uuid,jsonb,uuid,jsonb,text,jsonb)
 to authenticated;
