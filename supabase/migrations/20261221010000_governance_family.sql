-- Read-only family overview. No caller-provided enrolment, role, facts or dates.
create function authority_enrolment_private.family_guidance(eid uuid,expiry date)
returns jsonb language plpgsql stable set search_path='' as $$
declare
 org uuid; pack authority_enrolment_private.rule_packs; base jsonb; sources jsonb; day_at date;
 flags jsonb; local_options jsonb; variants jsonb:='{}'; question text; choices jsonb:='[]';
 choice jsonb; anchors jsonb:='{}'; evaluation jsonb; map_no integer;
begin
 select e.authority_id into org from authority_enrolment_private.general_enrolments e where e.id=eid;
 select p.* into pack from authority_enrolment_private.rule_packs p
 where p.profile=(select jurisdiction from authority_enrolment_private.legislative_events
  where authority_id=org and operation in ('map','clear') order by seq desc limit 1)
 and (now() at time zone p.zone)::date between p.valid_from and p.valid_until;
 if not found or pack.revision<>1 or pack.profile='EXAMPLE' then return null;end if;
 base:=authority_enrolment_private.config_baseline(org,pack.profile,pack.revision);
 if base is null then return null;end if;
 map_no:=(base->>'mapping')::int;
 day_at:=(now() at time zone pack.zone)::date;
 sources:=authority_enrolment_private.source_context(org,pack.profile,pack.revision,day_at);
 if not exists(select from jsonb_array_elements(sources) x where x->>'status'='reference') then return null;end if;
 select coalesce(jsonb_object_agg(r->>'id',base->'settings'->(r->>'id')),'{}'),
  coalesce(jsonb_agg(jsonb_build_object('label',r->>'label','enabled',base->'settings'->(r->>'id'))),'[]')
 into flags,local_options from jsonb_array_elements(pack.rules) r where r->>'mode'='local';
 -- Precompute only supported choices. A selection never leaves the browser.
 if pack.profile in ('AU-TAS','AU-QLD') then
  question:='continuing';choices:='[true,false]';
  if pack.profile='AU-TAS' and expiry is not null then anchors:=jsonb_build_object('expiry',expiry);end if;
 elsif pack.profile='GB-ENG' then question:='special_school';choices:='[true,false]';
 elsif pack.profile='US-NY' then question:='grade';choices:='[1,2,3,4,5,6,7,8,9,10,11,12]';
 end if;
 for choice in select value from jsonb_array_elements('[null]'::jsonb||choices) loop
  evaluation:=authority_enrolment_private.evaluate_pack(pack.profile,pack.revision,day_at,
   jsonb_build_object('facts',case when choice='null'::jsonb then '{}'::jsonb else jsonb_build_object(question,choice) end,
    'local',flags,'dates',anchors));
  variants:=variants||jsonb_build_object(coalesce(choice#>>'{}','default'),(
   select coalesce(jsonb_agg(jsonb_build_object('label',r->>'label','status',r->>'status','basis',r->>'basis',
    'opens',r->'opens','due',r->'due','missing',r->'missing')),'[]')
   from jsonb_array_elements(evaluation->'items') r where r->>'owner'='family' and r->>'status'<>'outside'
   and not (pack.profile='AU-VIC' and r->>'id'='area')
   and not (question is not distinct from 'grade' and choice='null'::jsonb and coalesce((r->'when') ? 'grade',false))));
 end loop;
 return jsonb_build_object('profile',pack.profile,'name',pack.jurisdiction,'zone',pack.zone,'day',day_at,
  'mapping',map_no,'revision',pack.revision,'options',local_options,'question',question,'choices',choices,'variants',variants,
  'sources',(select jsonb_agg(jsonb_build_object('title',x->>'title','url',x->>'url','state',x->>'review_state'))
    from jsonb_array_elements(sources) x where x->>'status'='reference'),
  'check',exists(select from jsonb_array_elements(sources) x where x->>'review_state'<>'checked' or x->>'operation'='flag'),
  'projection',authority_enrolment_private.pathway_projection(eid,map_no,pack.profile,pack.revision,day_at),
  'pending',(select count(*) from (select distinct on(request_no) action from authority_enrolment_private.pathway_events
   where enrolment_id=eid and mapping=map_no and revision=pack.revision order by request_no,seq desc) h
   where h.action in ('request','delegate','recall','appeal')));
end $$;
revoke all on function authority_enrolment_private.family_guidance(uuid,date) from public,anon,authenticated,service_role;

create function public.authority_family_dashboard() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare membership jsonb; files jsonb; inbox jsonb; queue jsonb; items jsonb:='[]'; row_data record;
begin
 membership:=public.authority_my_workspaces();
 if auth.uid() is null or (membership->>'staff_mfa_required')::boolean is distinct from false
 or coalesce(jsonb_array_length(membership->'guardian_enrolments'),0)=0 then raise insufficient_privilege;end if;
 files:=public.authority_registration(null);
 inbox:=public.authority_correspondence(null);
 queue:=public.authority_review_queue();
 if files->>'role' is distinct from 'guardian' then raise insufficient_privilege;end if;
 for row_data in
  select e.id,f.value as reg,q.value as evidence,m.value as mail
  from jsonb_array_elements(membership->'guardian_enrolments') l
  join authority_enrolment_private.general_enrolments e on e.id=(l->>'id')::uuid and e.guardian_user_id=auth.uid()
  join jsonb_array_elements(files->'items') f on f.value->>'id'=e.id::text
  join jsonb_array_elements(inbox->'items') m on m.value->>'id'=e.id::text
  join jsonb_array_elements(queue) q on q.value->>'id'=e.id::text and q.value->>'role'='guardian'
  where l->>'status'='active' and e.closed_at is null and e.claimed_at is not null
  and not exists(select from authority_enrolment_private.review_holds h where h.enrolment_id=e.id)
  order by e.learner_label,e.id
 loop
  if authority_enrolment_private.live_reviewer(row_data.id) is distinct from 'guardian' then raise insufficient_privilege;end if;
  items:=items||jsonb_build_array(jsonb_build_object('file',row_data.reg,
   'evidence',jsonb_build_object('state',row_data.evidence->>'state','focus',row_data.evidence->>'focus',
    'due',case when row_data.evidence->>'state'='waiting' then row_data.evidence->>'due' end),
   'unacknowledged',row_data.mail->'unacknowledged',
   'replies',(select coalesce(jsonb_agg(x.due order by x.due),'[]') from authority_enrolment_private.correspondence x
     where x.enrolment_id=row_data.id and x.operation='send' and x.capacity='officer' and x.due is not null
     and not exists(select from authority_enrolment_private.correspondence a where a.enrolment_id=x.enrolment_id
       and a.target=x.id and a.operation='send' and a.capacity='guardian')),
   'guide',authority_enrolment_private.family_guidance(row_data.id,(row_data.reg->>'expiry')::date)));
 end loop;
 return jsonb_build_object('role','guardian','today',files->>'today','checked',now(),'items',items);
end $$;
revoke all on function public.authority_family_dashboard() from public,anon,authenticated,service_role;
grant execute on function public.authority_family_dashboard() to authenticated;
