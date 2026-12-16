-- Requires the 2.3 isolation migration. No historical evidence is copied.
-- A seal commits to the submitted revision, not the authenticity of a manual upload.
create table authority_enrolment_private.integrity_baseline (
 enrolment_id uuid primary key, last_revision integer not null
);
lock table authority_enrolment_private.review_events in share row exclusive mode;
insert into authority_enrolment_private.integrity_baseline
 select enrolment_id,max(revision) from authority_enrolment_private.review_events group by enrolment_id;

create table authority_enrolment_private.evidence_origins (
 enrolment_id uuid not null, revision integer not null, pairing uuid not null,
 method text not null check(method in ('copied','selected','uploaded')),
 sources jsonb not null, primary key(enrolment_id,revision),
 foreign key(enrolment_id,revision) references authority_enrolment_private.review_events(enrolment_id,revision)
);
create table authority_enrolment_private.revision_seals (
 enrolment_id uuid not null, revision integer not null,
 digest bytea not null check(octet_length(digest)=32),
 sealed_at timestamptz not null default clock_timestamp(),
 primary key(enrolment_id,revision),
 foreign key(enrolment_id,revision) references authority_enrolment_private.review_events(enrolment_id,revision)
);
create table authority_enrolment_private.review_audit (
 sequence_id bigint generated always as identity primary key,
 enrolment_id uuid not null, revision integer, actor uuid,
 activity text not null, actor_role text, pairing uuid,
 occurred_at timestamptz not null default clock_timestamp()
);
create index review_audit_by_case on authority_enrolment_private.review_audit(enrolment_id,sequence_id desc);

create function authority_enrolment_private.reject_evidence_change()
returns trigger language plpgsql set search_path='' as $$
begin
 raise exception using errcode='PT409',message='Preserved record. Create a new revision.';
end $$;

do $install$
declare t text;
begin
 foreach t in array array['integrity_baseline','evidence_origins','revision_seals','review_audit',
 'review_events','submission_receipts','files'] loop
  execute format('alter table authority_enrolment_private.%I enable row level security',t);
  execute format('revoke all on authority_enrolment_private.%I from public,anon,authenticated,service_role',t);
  execute format('create trigger preserve_revision before update or delete or truncate on authority_enrolment_private.%I
   for each statement execute function authority_enrolment_private.reject_evidence_change()',t);
 end loop;
end $install$;

create function authority_enrolment_private.guard_append()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select from authority_enrolment_private.revision_seals where enrolment_id=new.enrolment_id and revision=new.revision)
 or exists(select from authority_enrolment_private.integrity_baseline where enrolment_id=new.enrolment_id and last_revision>=new.revision) then
  raise exception using errcode='PT409',message='This revision is closed.';
 end if;
 return new;
end $$;
create trigger guard_append before insert on authority_enrolment_private.files for each row execute function authority_enrolment_private.guard_append();
create trigger guard_append before insert on authority_enrolment_private.submission_receipts for each row execute function authority_enrolment_private.guard_append();
create trigger guard_append before insert on authority_enrolment_private.evidence_origins for each row execute function authority_enrolment_private.guard_append();

-- Explicit versioned encoding. No dependence on the caller's time zone or bytea_output.
create function authority_enrolment_private.revision_digest(eid uuid,rev integer)
returns bytea language sql stable security definer set search_path='' as $$
 select sha256(convert_to(jsonb_build_array('mylearna-v1',e.enrolment_id,e.revision,e.actor,e.actor_kind,
 e.action,e.data,extract(epoch from e.occurred_at),e.request_key,
 r.source,encode(r.input_hash,'hex'),encode(sha256(r.image),'hex'),
 p.pairing,p.method,p.sources,
 (select jsonb_agg(jsonb_build_array(f.ordinal,f.kind,encode(sha256(f.content),'hex')) order by f.ordinal)
 from authority_enrolment_private.files f where f.enrolment_id=eid and f.revision=rev))::text,'UTF8'))
 from authority_enrolment_private.review_events e
 left join authority_enrolment_private.submission_receipts r using(enrolment_id,revision)
 left join authority_enrolment_private.evidence_origins p using(enrolment_id,revision)
 where e.enrolment_id=eid and e.revision=rev
$$;

-- Deferred so validation, attachments and source metadata are committed atomically.
create function authority_enrolment_private.seal_revision()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into authority_enrolment_private.revision_seals(enrolment_id,revision,digest)
 values(new.enrolment_id,new.revision,authority_enrolment_private.revision_digest(new.enrolment_id,new.revision));
 insert into authority_enrolment_private.review_audit(enrolment_id,revision,actor,actor_role,activity)
 values(new.enrolment_id,new.revision,new.actor,new.actor_kind,new.action);
 return null;
end $$;
create constraint trigger seal_revision after insert on authority_enrolment_private.review_events
 deferrable initially deferred for each row execute function authority_enrolment_private.seal_revision();

create function authority_enrolment_private.audit_pairing()
returns trigger language plpgsql security definer set search_path='' as $$
declare event_name text;
begin
 if tg_op='INSERT' then event_name:='proposed';
 elsif new.revoked_at is distinct from old.revoked_at then event_name:=new.end_reason;
 elsif new.verified_at is distinct from old.verified_at then event_name:='verified';
 elsif new.confirmed_at is distinct from old.confirmed_at then event_name:='confirmed';
 else return null; end if;
 insert into authority_enrolment_private.review_audit(enrolment_id,actor,activity,pairing)
 values(new.enrolment_id,auth.uid(),'connection_'||event_name,new.id);
 return null;
end $$;
create trigger audit_pairing after insert or update on authority_enrolment_private.verified_pairings
 for each row execute function authority_enrolment_private.audit_pairing();

create function authority_enrolment_private.assert_integrity(eid uuid,rev integer)
returns void language plpgsql security definer set search_path='' as $$
begin
 if exists(select from authority_enrolment_private.review_events e
 left join authority_enrolment_private.revision_seals s using(enrolment_id,revision)
 left join authority_enrolment_private.integrity_baseline b using(enrolment_id)
 where e.enrolment_id=eid and (rev is null or e.revision=rev) and e.revision>coalesce(b.last_revision,0)
 and (s.digest is null or s.digest is distinct from authority_enrolment_private.revision_digest(eid,e.revision))) then
  raise exception using errcode='PT422',message='Review integrity check failed.';
 end if;
end $$;
-- Capture provenance only in the transaction creating a revision. Never relabel a retry.
create function authority_enrolment_private.attach_origin(eid uuid,rev integer,child uuid,mode text,refs jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare pair uuid; prior authority_enrolment_private.evidence_origins;
begin
 perform authority_enrolment_private.confirm_child(eid,child);
 pair:=(authority_enrolment_private.paired_child(eid)->>'proposal')::uuid;
 select * into prior from authority_enrolment_private.evidence_origins where enrolment_id=eid and revision=rev;
 if found then
  if prior.method<>mode or prior.sources<>refs or prior.pairing<>pair then
   raise exception using errcode='23505',message='Source selection changed.';
  end if;
  return;
 end if;
 insert into authority_enrolment_private.evidence_origins values(eid,rev,pair,mode,refs);
end $$;

alter function public.authority_review_submit(uuid,integer,uuid,text,uuid,uuid,timestamptz,jsonb,text) set schema authority_enrolment_private;
revoke all on function authority_enrolment_private.authority_review_submit(uuid,integer,uuid,text,uuid,uuid,timestamptz,jsonb,text) from public,anon,authenticated,service_role;
create function public.authority_review_submit(p_enrolment_id uuid,p_version integer,p_key uuid,p_statement text,p_learner_id uuid,p_sample_id uuid,p_updated_at timestamptz,p_direct jsonb,p_image text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare result jsonb;
begin
 result:=authority_enrolment_private.authority_review_submit(p_enrolment_id,p_version,p_key,p_statement,p_learner_id,p_sample_id,p_updated_at,p_direct,p_image);
 if p_direct is null then
  perform authority_enrolment_private.attach_origin(p_enrolment_id,(result->>'version')::integer,p_learner_id,'copied',
   jsonb_build_array(jsonb_build_object('kind','portfolio','id',p_sample_id,'epoch',extract(epoch from p_updated_at))));
 end if;
 return result;
end $$;
revoke all on function public.authority_review_submit(uuid,integer,uuid,text,uuid,uuid,timestamptz,jsonb,text) from public,anon,authenticated,service_role;
grant execute on function public.authority_review_submit(uuid,integer,uuid,text,uuid,uuid,timestamptz,jsonb,text) to authenticated;

alter function public.authority_review_bundle(uuid,integer,uuid,text,uuid,uuid,timestamptz,jsonb,text,jsonb,jsonb) set schema authority_enrolment_private;
revoke all on function authority_enrolment_private.authority_review_bundle(uuid,integer,uuid,text,uuid,uuid,timestamptz,jsonb,text,jsonb,jsonb) from public,anon,authenticated,service_role;
create function public.authority_review_bundle(p_enrolment_id uuid,p_version integer,p_key uuid,p_statement text,p_learner_id uuid,p_sample_id uuid,p_updated_at timestamptz,p_direct jsonb,p_image text,p_extra jsonb,p_files jsonb)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare result jsonb;
begin
 result:=authority_enrolment_private.authority_review_bundle(p_enrolment_id,p_version,p_key,p_statement,p_learner_id,p_sample_id,p_updated_at,p_direct,p_image,p_extra,p_files);
 if p_direct is null then
  perform authority_enrolment_private.attach_origin(p_enrolment_id,(result->>'version')::integer,p_learner_id,'copied',
   jsonb_build_array(jsonb_build_object('kind','portfolio','id',p_sample_id,'epoch',extract(epoch from p_updated_at))));
 end if;
 return result;
end $$;
revoke all on function public.authority_review_bundle(uuid,integer,uuid,text,uuid,uuid,timestamptz,jsonb,text,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.authority_review_bundle(uuid,integer,uuid,text,uuid,uuid,timestamptz,jsonb,text,jsonb,jsonb) to authenticated;

alter function public.authority_review_share(uuid,integer,uuid,uuid,jsonb,text,jsonb,jsonb) set schema authority_enrolment_private;
revoke all on function authority_enrolment_private.authority_review_share(uuid,integer,uuid,uuid,jsonb,text,jsonb,jsonb) from public,anon,authenticated,service_role;
create function public.authority_review_share(p_enrolment_id uuid,p_version integer,p_key uuid,p_child uuid,p_sources jsonb,p_statement text,p_samples jsonb,p_files jsonb)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare result jsonb; refs jsonb:='[]'; ids jsonb:='[]'; item jsonb; k text; stamp timestamptz; fam uuid; method text:='selected'; observed date;
begin
 if authority_enrolment_private.live_reviewer(p_enrolment_id) is distinct from 'guardian' then raise insufficient_privilege; end if;
 perform 1 from authority_enrolment_private.enrolments where id=p_enrolment_id for update;
 perform authority_enrolment_private.confirm_child(p_enrolment_id,p_child);
 select family_id into strict fam from authority_enrolment_private.family_links where enrolment_id=p_enrolment_id;
 if jsonb_typeof(p_sources) is distinct from 'array' or jsonb_array_length(p_sources) not between 1 and 4 then
  raise exception using errcode='22023',message='Choose individual examples.';
 end if;
 for item in select value from jsonb_array_elements(p_sources) loop
  k:=item->>'id';
  if k is null or ids ? k then raise exception using errcode='PT409',message='Refresh your selection.'; end if;
  if k='report' then
   method:='uploaded';
   refs:=refs||jsonb_build_object('kind','pdf');
  else
   if left(k,1)='e' then
    select updated_at,observed_on into stamp,observed from public.evidence_entries
      where id=substr(k,2)::uuid and learner_id=p_child and family_id=fam and include_in_portfolio for update;
   elsif left(k,1)='c' then
    select updated_at,planned_date into stamp,observed from public.calendar_items
      where id=substr(k,2)::uuid and learner_id=p_child and family_id=fam for share;
   else raise exception using errcode='22023',message='Unsupported source.';
   end if;
   if stamp is null or stamp is distinct from (item->>'updatedAt')::timestamptz
    or observed is distinct from (p_samples->jsonb_array_length(ids)->>'observed_on')::date then
    raise exception using errcode='PT409',message='Refresh the selected source.';
   end if;
   refs:=refs||jsonb_build_object('kind',case left(k,1) when 'e' then 'portfolio' else 'calendar' end,
      'id',substr(k,2)::uuid,'epoch',extract(epoch from stamp));
  end if;
  ids:=ids||jsonb_build_array(k);
 end loop;
 result:=authority_enrolment_private.authority_review_share(p_enrolment_id,p_version,p_key,p_child,ids,p_statement,p_samples,p_files);
 perform authority_enrolment_private.attach_origin(p_enrolment_id,(result->>'version')::integer,p_child,method,refs);
 return result;
end $$;
revoke all on function public.authority_review_share(uuid,integer,uuid,uuid,jsonb,text,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.authority_review_share(uuid,integer,uuid,uuid,jsonb,text,jsonb,jsonb) to authenticated;
-- Access means a successful server response, including background refreshes.
-- No browser download or human review is inferred from an API response.
create function authority_enrolment_private.check_access(eid uuid,rev integer,kind text)
returns void language plpgsql security definer set search_path='' as $$
declare who text;
begin
 who:=authority_enrolment_private.live_reviewer(eid);
 perform authority_enrolment_private.assert_integrity(eid,rev);
 insert into authority_enrolment_private.review_audit(enrolment_id,revision,actor,actor_role,activity)
 values(eid,rev,auth.uid(),who,kind);
end $$;

alter function public.authority_review_read(uuid) set schema authority_enrolment_private;
revoke all on function authority_enrolment_private.authority_review_read(uuid) from public,anon,authenticated,service_role;
create function public.authority_review_read(p_enrolment_id uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare result jsonb;
begin
 perform authority_enrolment_private.check_access(p_enrolment_id,null,'access_read');
 result:=authority_enrolment_private.authority_review_read(p_enrolment_id);
 result:=result||jsonb_build_object('seals',coalesce((
  select jsonb_object_agg(revision::text,encode(digest,'hex')) from authority_enrolment_private.revision_seals
  where enrolment_id=p_enrolment_id and revision<=(result->>'version')::integer
 ),'{}'::jsonb));
 return result;
end $$;
revoke all on function public.authority_review_read(uuid) from public,anon,authenticated,service_role;
grant execute on function public.authority_review_read(uuid) to authenticated;

alter function public.authority_review_files(uuid,integer) set schema authority_enrolment_private;
revoke all on function authority_enrolment_private.authority_review_files(uuid,integer) from public,anon,authenticated,service_role;
create function public.authority_review_files(p_enrolment_id uuid,p_revision integer)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare result jsonb;
begin
 perform authority_enrolment_private.check_access(p_enrolment_id,p_revision,'access_files');
 result:=authority_enrolment_private.authority_review_files(p_enrolment_id,p_revision);
 -- A direct text submission via review_write can have no separate file receipt.
 if result is null and exists(
  select from authority_enrolment_private.review_events e join authority_enrolment_private.revision_seals using(enrolment_id,revision)
  where e.enrolment_id=p_enrolment_id and e.revision=p_revision and e.action in ('submit','reply') and e.data ? 'samples'
 ) then result:=jsonb_build_object('source','direct','files','[]'::jsonb); end if;
 if result is not null then
  result:=result||jsonb_build_object('integrity',coalesce((
   select jsonb_build_object('digest',encode(s.digest,'hex'),'method',coalesce(p.method,'direct'),
    'kinds',(select jsonb_agg(o.value->>'kind' order by o.ordinality) from jsonb_array_elements(p.sources) with ordinality o))
   from authority_enrolment_private.revision_seals s
   left join authority_enrolment_private.evidence_origins p using(enrolment_id,revision)
   where s.enrolment_id=p_enrolment_id and s.revision=p_revision
  ),'{"method":"legacy"}'::jsonb));
 end if;
 return result;
end $$;
revoke all on function public.authority_review_files(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.authority_review_files(uuid,integer) to authenticated;

alter function public.authority_review_receipt(uuid) set schema authority_enrolment_private;
revoke all on function authority_enrolment_private.authority_review_receipt(uuid) from public,anon,authenticated,service_role;
create function public.authority_review_receipt(p_enrolment_id uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare result jsonb;
begin
 perform authority_enrolment_private.check_access(p_enrolment_id,null,'access_receipt');
 result:=authority_enrolment_private.authority_review_receipt(p_enrolment_id);
 
 return result;
end $$;
revoke all on function public.authority_review_receipt(uuid) from public,anon,authenticated,service_role;
grant execute on function public.authority_review_receipt(uuid) to authenticated;

alter function public.authority_review_image(uuid) set schema authority_enrolment_private;
revoke all on function authority_enrolment_private.authority_review_image(uuid) from public,anon,authenticated,service_role;
create function public.authority_review_image(p_enrolment_id uuid)
returns text language plpgsql volatile security definer set search_path='' as $$
declare result text;
begin
 perform authority_enrolment_private.check_access(p_enrolment_id,null,'access_image');
 result:=authority_enrolment_private.authority_review_image(p_enrolment_id);
 
 return result;
end $$;
revoke all on function public.authority_review_image(uuid) from public,anon,authenticated,service_role;
grant execute on function public.authority_review_image(uuid) to authenticated;

-- Only an MFA-authorised registrar in this authority may inspect the activity log.
create function public.authority_review_audit(p_enrolment_id uuid,p_before bigint default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 perform authority_enrolment_private.lock_case(p_enrolment_id,true);
 select coalesce(jsonb_agg(to_jsonb(t) order by t.seq desc),'[]') into result from (
  select sequence_id seq,occurred_at at_time,activity,actor_role,revision
  from authority_enrolment_private.review_audit where enrolment_id=p_enrolment_id
   and (p_before is null or sequence_id<p_before)
  order by sequence_id desc limit 50
 ) t;
 insert into authority_enrolment_private.review_audit(enrolment_id,actor,actor_role,activity)
 values(p_enrolment_id,auth.uid(),'registrar','access_audit');
 return result;
end $$;
revoke all on function public.authority_review_audit(uuid,bigint),
 authority_enrolment_private.reject_evidence_change(),authority_enrolment_private.guard_append(),
 authority_enrolment_private.revision_digest(uuid,integer),authority_enrolment_private.seal_revision(),
 authority_enrolment_private.audit_pairing(),authority_enrolment_private.assert_integrity(uuid,integer),
 authority_enrolment_private.attach_origin(uuid,integer,uuid,text,jsonb),
 authority_enrolment_private.check_access(uuid,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.authority_review_audit(uuid,bigint) to authenticated;
notify pgrst,'reload schema';

