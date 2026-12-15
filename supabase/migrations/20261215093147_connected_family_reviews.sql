-- No automatic backfill from historic submissions.
create table authority_enrolment_private.family_links (
 enrolment_id uuid primary key references authority_enrolment_private.enrolments(id),
 guardian_id uuid not null, learner_id uuid not null, family_id uuid not null,
 confirmed_at timestamptz not null default now()
);
alter table authority_enrolment_private.family_links enable row level security;
revoke all on authority_enrolment_private.family_links from public,anon,authenticated;

-- A unique full name qualifies a candidate. Guardian confirms on submission.
create or replace function public.authority_review_learners(p_enrolment_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if authority_enrolment_private.live_reviewer(p_enrolment_id) is distinct from 'guardian' then
   raise exception using errcode='42501',message='Review unavailable.';
 end if;
 return (select case when count(*)=1 then jsonb_agg(jsonb_build_object('id',l.id,'label',concat_ws(' ',l.first_name,l.surname))) else '[]'::jsonb end
 from authority_enrolment_private.enrolments e
 join public.family_members m on m.user_id=e.guardian_user_id and m.role in ('owner','parent')
 join public.learners l on l.family_id=m.family_id
 left join authority_enrolment_private.family_links b on b.enrolment_id=e.id
 where e.id=p_enrolment_id and e.guardian_user_id=auth.uid() and e.closed_at is null and e.claimed_at is not null
 and btrim(l.first_name)<>'' and btrim(l.surname)<>''
 and lower(btrim(l.first_name)||' '||btrim(l.surname))=lower(btrim(e.learner_label))
 and (b.enrolment_id is null or (b.guardian_id=m.user_id and b.learner_id=l.id and b.family_id=l.family_id)));
end $$;

create function authority_enrolment_private.confirm_child(eid uuid, child uuid)
returns void language plpgsql security definer set search_path='' as $$
declare family uuid;
begin
 perform 1 from authority_enrolment_private.enrolments where id=eid for update;
 select l.family_id into family from public.learners l join public.family_members m using(family_id)
 where l.id=child and m.user_id=auth.uid() and m.role in ('owner','parent') for share of m,l;
 if not found or child::text is distinct from (public.authority_review_learners(eid)->0->>'id') then
   raise exception using errcode='PT409',message='Check the matching learner.';
 end if;
 insert into authority_enrolment_private.family_links(enrolment_id,guardian_id,learner_id,family_id)
 values(eid,auth.uid(),child,family) on conflict do nothing;
end $$;
revoke all on function authority_enrolment_private.confirm_child(uuid,uuid) from public,anon,authenticated;

CREATE OR REPLACE FUNCTION public.authority_review_samples(p_enrolment_id uuid, p_learner_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if public.authority_review_read(p_enrolment_id)->>'role' is distinct from 'guardian' then
    raise exception using errcode='42501',message='Review unavailable.';
  end if;
  return (
    select coalesce(jsonb_agg(to_jsonb(q) order by q.observed_on desc,q.id),'[]'::jsonb)
    from (
      select e.id,coalesce(nullif(btrim(e.title),''),'Learning sample') as title,
        e.what_happened as body,e.observed_on,e.updated_at
      from public.evidence_entries e
      join public.learners l on l.id=e.learner_id and l.family_id=e.family_id
      where l.id=p_learner_id and l.id::text=(public.authority_review_learners(p_enrolment_id)->0->>'id') and e.include_in_portfolio is true
        and e.updated_at is not null and e.observed_on is not null
        and char_length(btrim(e.title))<=150 is not false
        and char_length(e.what_happened)<=1800 and e.what_happened ~ '[^[:space:]]'
        and exists (select 1 from public.family_members m where m.family_id=e.family_id
          and m.user_id=auth.uid() and m.role in ('owner','parent'))
        and not exists (select 1 from public.evidence_entry_learner_links x where x.evidence_entry_id=e.id
          and (x.family_id is distinct from e.family_id or x.learner_id is distinct from l.id))
      order by e.observed_on desc,e.id limit 40
    ) q
  );
end; $function$
;

CREATE OR REPLACE FUNCTION authority_enrolment_private.valid_event(a text, v jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare sample jsonb;
begin
  if jsonb_typeof(v) is distinct from 'object' or octet_length(v::text)>24576 then return false; end if;
  if a='request' then
    return v-array['focus','prompt','due']='{}'::jsonb
       and authority_enrolment_private.review_text(v,'focus',80)
       and authority_enrolment_private.review_text(v,'prompt',800)
       and (v->>'due') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
       and (v->>'due')::date is not null;
  elsif a='submit' then
    if v-array['statement','samples']<>'{}'::jsonb
       or not authority_enrolment_private.review_text(v,'statement',2000)
       or jsonb_typeof(v->'samples') is distinct from 'array' then return false; end if;
    if jsonb_array_length(v->'samples') not between 1 and 4 then return false; end if;
    for sample in select value from jsonb_array_elements(v->'samples') loop
      if jsonb_typeof(sample)<>'object' or sample-array['title','body','observed_on']<>'{}'::jsonb
         or not authority_enrolment_private.review_text(sample,'title',150)
         or not authority_enrolment_private.review_text(sample,'body',1800)
         or (sample->>'observed_on') is null
         or (sample->>'observed_on') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
         or (sample->>'observed_on')::date is null then return false; end if;
    end loop;
    return true;
  elsif a='reply' and v?'samples' then
    return v-array['text','samples']='{}'::jsonb and authority_enrolment_private.review_text(v,'text',1200)
      and authority_enrolment_private.valid_event('submit',jsonb_build_object('statement',v->>'text','samples',v->'samples'));
  elsif a in ('question','reply') then
    return v-'text'='{}'::jsonb and authority_enrolment_private.review_text(v,'text',1200);
  elsif a='record' then
    return v-array['finding','reason']='{}'::jsonb and v->>'finding' in ('sufficient','visit')
       and authority_enrolment_private.review_text(v,'reason',1500);
  end if;
  return false;
exception when data_exception then return false;
end; $function$
;

CREATE OR REPLACE FUNCTION public.authority_review_submit(p_enrolment_id uuid, p_version integer, p_key uuid, p_statement text, p_learner_id uuid, p_sample_id uuid, p_updated_at timestamp with time zone, p_direct jsonb, p_image text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  src text;
  img bytea;
  fingerprint bytea;
  work jsonb;
  prior record;
  out_event jsonb;
begin
  if authority_enrolment_private.live_reviewer(p_enrolment_id) is distinct from 'guardian' then
    raise exception using errcode='42501',message='Review unavailable.';
  end if;
  perform 1 from authority_enrolment_private.enrolments where id=p_enrolment_id for update;
  if authority_enrolment_private.live_reviewer(p_enrolment_id) is distinct from 'guardian' then
    raise exception using errcode='42501',message='Review unavailable.';
  end if;
  if p_key is null or p_version is null or p_statement is null or length(p_statement)>2000
    or (p_direct is null and (p_learner_id is null or p_sample_id is null or p_updated_at is null))
    or (p_direct is not null and (p_learner_id is not null or p_sample_id is not null or p_updated_at is not null
        or octet_length(p_direct::text)>24576)) then
    raise exception using errcode='22023',message='Choose one source and supply a statement.';
  end if;
  src:=case when p_direct is null then 'portfolio' else 'direct' end;
  img:=authority_enrolment_private.submission_png(p_image);
  fingerprint:=sha256(convert_to(jsonb_build_array(p_version,p_statement,p_learner_id,p_sample_id,
    extract(epoch from p_updated_at),p_direct,encode(sha256(img),'hex'))::text,'UTF8'));
  -- Retry only a byte-equivalent request. A raw text submission cannot be
  -- relabelled as a portfolio entry or receive a new image after the fact.
  select ev.revision,r.input_hash into prior
  from authority_enrolment_private.review_events ev
  left join authority_enrolment_private.submission_receipts r
    on r.enrolment_id=ev.enrolment_id and r.revision=ev.revision
  where ev.enrolment_id=p_enrolment_id and ev.actor=auth.uid() and ev.request_key=p_key;
  if found then
    if prior.input_hash is distinct from fingerprint then
      raise exception using errcode='23505',message='Request already used.';
    end if;
    return jsonb_build_object('version',prior.revision,'state','ready');
  end if;
  if src='portfolio' then
    perform authority_enrolment_private.confirm_child(p_enrolment_id,p_learner_id);
    -- Never trust posted sample text in portfolio mode. Recheck the owner,
    -- learner, single-learner scope and exact version at the point of copying.
    select jsonb_build_object('title',coalesce(nullif(btrim(e.title),''),'Learning sample'),
      'body',e.what_happened,'observed_on',e.observed_on) into work
    from public.evidence_entries e
    join public.learners l on l.id=e.learner_id and l.family_id=e.family_id
    join public.family_members m on m.family_id=l.family_id
    where m.user_id=auth.uid() and m.role in ('owner','parent')
      and l.id=p_learner_id and e.id=p_sample_id and e.updated_at=p_updated_at
      and e.include_in_portfolio is true
    for share of m,l for update of e;
    if not found or exists(
      select 1 from public.evidence_entry_learner_links x where x.evidence_entry_id=p_sample_id
        and (x.learner_id is distinct from p_learner_id or x.family_id is distinct from
              (select l.family_id from public.learners l where l.id=p_learner_id))
    ) then
      raise exception using errcode='PT409',message='The selected sample is unavailable. Refresh and choose again.';
    end if;
  else work:=p_direct;
  end if;
  out_event:=public.authority_review_write(p_enrolment_id,p_version,p_key,'submit',
    jsonb_build_object('statement',p_statement,'samples',jsonb_build_array(work)));
  insert into authority_enrolment_private.submission_receipts(enrolment_id,revision,source,input_hash,image)
    values(p_enrolment_id,(out_event->>'version')::integer,src,fingerprint,img);
  return out_event;
end; $function$
;

CREATE OR REPLACE FUNCTION public.authority_review_bundle(p_enrolment_id uuid, p_version integer, p_key uuid, p_statement text, p_learner_id uuid, p_sample_id uuid, p_updated_at timestamp with time zone, p_direct jsonb, p_image text, p_extra jsonb, p_files jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  f jsonb;
  b bytea;
  n int := 0;
  src text;
  img bytea;
  fingerprint bytea;
  work jsonb;
  prior record;
  out_event jsonb;
begin
  if authority_enrolment_private.live_reviewer(p_enrolment_id) is distinct from 'guardian' then
    raise exception using errcode='42501',message='Review unavailable.';
  end if;
  perform 1 from authority_enrolment_private.enrolments where id=p_enrolment_id for update;
  if authority_enrolment_private.live_reviewer(p_enrolment_id) is distinct from 'guardian' then
    raise exception using errcode='42501',message='Review unavailable.';
  end if;
  if p_key is null or p_version is null or p_statement is null or length(p_statement)>2000
    or (p_direct is null and (p_learner_id is null or p_sample_id is null or p_updated_at is null))
    or (p_direct is not null and (p_learner_id is not null or p_sample_id is not null or p_updated_at is not null
        or octet_length(p_direct::text)>24576)) then
    raise exception using errcode='22023',message='Choose one source and supply a statement.';
  end if;
  if jsonb_typeof(p_extra) is distinct from 'array' or jsonb_array_length(p_extra)>3
     or jsonb_typeof(p_files) is distinct from 'array' or jsonb_array_length(p_files)>4
     or octet_length(p_files::text)>3000000 or p_image is not null then
    raise exception using errcode='22023', message='Invalid attachment bundle.';
  end if;
  src:=case when p_direct is null then 'portfolio' else 'direct' end;
  img:=authority_enrolment_private.submission_png(p_image);
  fingerprint:=sha256(convert_to(jsonb_build_array(p_version,p_statement,p_learner_id,p_sample_id,
    extract(epoch from p_updated_at),p_direct,p_extra,p_files)::text,'UTF8'));
  -- Retry only a byte-equivalent request. A raw text submission cannot be
  -- relabelled as a portfolio entry or receive a new image after the fact.
  select ev.revision,r.input_hash into prior
  from authority_enrolment_private.review_events ev
  left join authority_enrolment_private.submission_receipts r
    on r.enrolment_id=ev.enrolment_id and r.revision=ev.revision
  where ev.enrolment_id=p_enrolment_id and ev.actor=auth.uid() and ev.request_key=p_key;
  if found then
    if prior.input_hash is distinct from fingerprint then
      raise exception using errcode='23505',message='Request already used.';
    end if;
    return jsonb_build_object('version',prior.revision,'state','ready');
  end if;
  if src='portfolio' then
    perform authority_enrolment_private.confirm_child(p_enrolment_id,p_learner_id);
    -- Never trust posted sample text in portfolio mode. Recheck the owner,
    -- learner, single-learner scope and exact version at the point of copying.
    select jsonb_build_object('title',coalesce(nullif(btrim(e.title),''),'Learning sample'),
      'body',e.what_happened,'observed_on',e.observed_on) into work
    from public.evidence_entries e
    join public.learners l on l.id=e.learner_id and l.family_id=e.family_id
    join public.family_members m on m.family_id=l.family_id
    where m.user_id=auth.uid() and m.role in ('owner','parent')
      and l.id=p_learner_id and e.id=p_sample_id and e.updated_at=p_updated_at
      and e.include_in_portfolio is true
    for share of m,l for update of e;
    if not found or exists(
      select 1 from public.evidence_entry_learner_links x where x.evidence_entry_id=p_sample_id
        and (x.learner_id is distinct from p_learner_id or x.family_id is distinct from
              (select l.family_id from public.learners l where l.id=p_learner_id))
    ) then
      raise exception using errcode='PT409',message='The selected sample is unavailable. Refresh and choose again.';
    end if;
  else work:=p_direct;
  end if;
  if exists(select 1 from authority_enrolment_private.review_events
     where enrolment_id=p_enrolment_id and revision=p_version and action='question') then
    out_event:=public.authority_review_write(p_enrolment_id,p_version,p_key,'reply',
      jsonb_build_object('text',p_statement,'samples',jsonb_build_array(work)||p_extra));
  else
      out_event:=public.authority_review_write(p_enrolment_id,p_version,p_key,'submit',
    jsonb_build_object('statement',p_statement,'samples',jsonb_build_array(work)||p_extra));
  end if;
  insert into authority_enrolment_private.submission_receipts(enrolment_id,revision,source,input_hash,image)
    values(p_enrolment_id,(out_event->>'version')::integer,src,fingerprint,img);
  for f in select value from jsonb_array_elements(p_files) loop
    n:=n+1;
    if f->>'kind'='png' then
      b:=authority_enrolment_private.submission_png(f->>'content');
    elsif f->>'kind'='pdf' then
      b:=decode(f->>'content','base64');
      if octet_length(b) not between 64 and 1048576 or substring(b from 1 for 5)<>convert_to('%PDF-','UTF8')
         or position(convert_to('%%EOF','UTF8') in substring(b from greatest(1,octet_length(b)-64)))=0 then
        raise exception using errcode='22023', message='Invalid PDF.';
      end if;
    else raise exception using errcode='22023',message='Invalid file type.';
    end if;
    insert into authority_enrolment_private.files values(p_enrolment_id,(out_event->>'version')::int,n,f->>'kind',b);
  end loop;
  return out_event;
end; $function$
;

CREATE OR REPLACE FUNCTION public.authority_review_queue()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', e.id,'learner', e.learner_label, 'authority',o.name,
    'role', case when e.guardian_user_id=auth.uid() then 'guardian' else 'officer' end,
    'state', case when e.closed_at is not null then 'closed'
                  when e.claimed_at is null and recent.action is not null then 'invite'
                  else authority_enrolment_private.review_state(recent.action) end,
    'submitted',exists(select 1 from authority_enrolment_private.review_events h where h.enrolment_id=e.id and h.action='submit'),
    'reviewed',exists(select 1 from authority_enrolment_private.review_events h where h.enrolment_id=e.id and h.action='record'),
    'focus',first_request.data->>'focus','due',first_request.data->>'due')
    order by coalesce(recent.occurred_at,e.created_at) desc, e.id),'[]'::jsonb)
  from authority_enrolment_private.enrolments e
  join authority_enrolment_private.organisations o on o.id=e.authority_id
  left join lateral (select data from authority_enrolment_private.review_events where enrolment_id=e.id
    and action='request' order by revision desc limit 1) first_request on true
  left join lateral (select action,occurred_at from authority_enrolment_private.review_events
                      where enrolment_id=e.id order by revision desc limit 1) recent on true
  where auth.uid() is not null and o.verified_at<=now() and o.suspended_at is null
    and ((coalesce(e.assigned_officer_id,e.created_by)=auth.uid()
      and authority_enrolment_private.staff_has_access(e.authority_id,true)
      and not authority_enrolment_private.conflicted(e.guardian_user_id,e.guardian_email,auth.uid()))
      or (e.guardian_user_id=auth.uid() and authority_enrolment_private.is_active_guardian(e.id)
          and not exists(select 1 from authority_enrolment_private.staff s
              where s.authority_id=e.authority_id and s.user_id=auth.uid() and s.active)));
$function$
;

-- Check source ownership independently from the guardian's edited copy.
create function public.authority_review_share(p_enrolment_id uuid,p_version int,p_key uuid,
 p_child uuid,p_sources jsonb,p_statement text,p_samples jsonb,p_files jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare k text; fam uuid;
begin
 perform authority_enrolment_private.confirm_child(p_enrolment_id,p_child);
 select family_id into strict fam from authority_enrolment_private.family_links where enrolment_id=p_enrolment_id;
 if jsonb_typeof(p_sources) is distinct from 'array' or jsonb_typeof(p_samples) is distinct from 'array'
 or jsonb_array_length(p_sources) not between 1 and 4 or jsonb_array_length(p_sources)<>jsonb_array_length(p_samples)
 then raise exception using errcode='22023',message='Check selected examples.'; end if;
 for k in select jsonb_array_elements_text(p_sources) loop
   if left(k,1)='e' then
     perform 1 from public.evidence_entries e where e.id=substr(k,2)::uuid and e.family_id=fam
       and e.learner_id=p_child and e.include_in_portfolio
       and not exists(select 1 from public.evidence_entry_learner_links x where x.evidence_entry_id=e.id
         and (x.learner_id is distinct from p_child or x.family_id is distinct from fam)) for update;
   elsif left(k,1)='c' then
     perform 1 from public.calendar_items where id=substr(k,2)::uuid and family_id=fam and learner_id=p_child for share;
   elsif k='report' and jsonb_array_length(p_sources)=1 and jsonb_array_length(p_files)=1 and p_files->0->>'kind'='pdf' then
     continue;
   else raise exception using errcode='22023',message='Unknown source.'; end if;
   if not found then raise exception using errcode='PT409',message='Sample unavailable.'; end if;
 end loop;
 return public.authority_review_bundle(p_enrolment_id,p_version,p_key,p_statement,null,null,null,
    p_samples->0,null,p_samples-0,p_files);
end $$;
revoke all on function public.authority_review_share(uuid,int,uuid,uuid,jsonb,text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.authority_review_share(uuid,int,uuid,uuid,jsonb,text,jsonb,jsonb) to authenticated;
notify pgrst, 'reload schema';
