-- Assessment support for the assigned reviewer. Reuse the sealed decision ledger.
-- The client already has the submitted review. Return only applicable arrangements,
-- never the application reasons, private portfolio, or exemption documents.
create function public.authority_review_assessment(
 p_authority_id uuid,p_enrolment_id uuid,p_version integer,p_action text default 'read',
 p_key uuid default null,p_token jsonb default null,p_data jsonb default '{}')
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare
 e authority_enrolment_private.enrolments; pack authority_enrolment_private.rule_packs;
 current_rev int; map_no int; region text; local_day date; day_at date:=(now() at time zone 'UTC')::date;
 projection jsonb; token jsonb; usable boolean:=false;
begin
 if p_action is null or p_action not in ('read','question','record') or p_version is null then raise invalid_parameter_value;end if;
 perform authority_enrolment_private.require_admin(p_authority_id);
 perform pg_advisory_xact_lock(hashtextextended('legislation:'||p_authority_id::text,0));
 e:=authority_enrolment_private.lock_case(p_enrolment_id,false);
 if e.authority_id is distinct from p_authority_id or e.claimed_at is null or e.closed_at is not null
  or coalesce(e.assigned_officer_id,e.created_by) is distinct from auth.uid()
  or exists(select from authority_enrolment_private.tas_routes where enrolment_id=p_enrolment_id)
  or authority_enrolment_private.live_reviewer(p_enrolment_id) is distinct from 'officer'
 then raise insufficient_privilege;end if;
 perform authority_enrolment_private.assert_integrity(p_enrolment_id,null);
 -- Let the existing writer validate an identical retry without a second append.
 if p_action<>'read' and exists(select from authority_enrolment_private.review_events
  where enrolment_id=p_enrolment_id and actor=auth.uid() and request_key=p_key) then
  return public.authority_review_write(p_enrolment_id,p_version,p_key,p_action,p_data);
 end if;
 select coalesce(max(revision),0) into current_rev from authority_enrolment_private.review_events where enrolment_id=p_enrolment_id;
 if current_rev<>p_version then raise exception using errcode='PT409';end if;
 select seq,jurisdiction into map_no,region from authority_enrolment_private.legislative_events
  where authority_id=p_authority_id and operation in ('map','clear') order by seq desc limit 1;
 select * into pack from authority_enrolment_private.rule_packs where profile=region
  and (now() at time zone zone)::date between valid_from and valid_until;
 usable:=found and pack.revision=1 and region<>'EXAMPLE';
 if usable then
  local_day:=(now() at time zone pack.zone)::date;
  projection:=authority_enrolment_private.pathway_projection(e.id,map_no,region,pack.revision,local_day);
 end if;
 token:=jsonb_build_object('authority',p_authority_id,'id',e.id,'assignment',e.assignment_revision,
  'review',current_rev,'mapping',map_no,'pack',pack.revision,'day',day_at,'local',local_day,
  'pathways',(select max(seq) from authority_enrolment_private.pathway_events where enrolment_id=e.id));
 if p_action='read' then
  return jsonb_build_object('token',token,'today',day_at,'profile',region,'day',local_day,'zone',pack.zone,'projection',projection);
 end if;
 if token is distinct from p_token or not (p_data ? (case when p_action='record' then 'reason' else 'text' end))
  then raise exception using errcode='PT409';end if;
 return public.authority_review_write(p_enrolment_id,p_version,p_key,p_action,p_data);
end $$;
revoke all on function public.authority_review_assessment(uuid,uuid,integer,text,uuid,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.authority_review_assessment(uuid,uuid,integer,text,uuid,jsonb,jsonb) to authenticated;
