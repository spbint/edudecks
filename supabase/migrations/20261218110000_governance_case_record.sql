-- Compose one assigned case under the enrolment lock. Do not fetch the family journal,
-- unrelated enrolments or file bytes. Evidence reads retain integrity and audit checks.
create function public.authority_case_record(p_authority_id uuid,p_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 e authority_enrolment_private.enrolments;
 header jsonb; review jsonb; messages jsonb; registration jsonb;
begin
 perform authority_enrolment_private.require_admin(p_authority_id);
 e:=authority_enrolment_private.lock_case(p_id,false);
 if e.authority_id is distinct from p_authority_id or e.closed_at is not null
    or coalesce(e.assigned_officer_id,e.created_by) is distinct from auth.uid()
    or authority_enrolment_private.live_reviewer(p_id) is distinct from 'officer'
 then raise insufficient_privilege;end if;
 header:=jsonb_build_object('id',e.id,'name',e.learner_label,'contact',e.guardian_email,
   'authority',(select name from authority_enrolment_private.organisations where id=e.authority_id),
   'opened',e.created_at,'accepted',e.claimed_at,'inviteExpiry',e.expires_at,'assignment',e.assignment_revision,
   'asOf',now(),'today',(now() at time zone 'UTC')::date);
 review:=public.authority_review_read(p_id);
 if review->>'role' is distinct from 'officer' then raise insufficient_privilege;end if;
 if e.claimed_at is null then
   return header||jsonb_build_object('enrolment',review->'enrolment_events');
 end if;
 registration:=public.authority_registration(p_authority_id,p_id,'read');
 messages:=public.authority_correspondence(p_authority_id,p_id,'read');
 if messages->>'role' is distinct from 'officer' or registration->>'reference' is distinct from p_id::text
 then raise insufficient_privilege;end if;
 return header||jsonb_build_object(
   'enrolment',review->'enrolment_events','reviews',review->'events','seals',review->'seals','state',review->>'state',
   'registration',registration->'history','messages',messages->'history',
   'plans',public.authority_review_planning(p_id)->'plans',
   'visits',coalesce((select jsonb_agg(jsonb_build_object('action',v.action,'revision',v.revision,'series',v.series,
       'starts',v.starts,'occurred',v.occurred,'checklist',v.checklist,'details',v.details,
       'actor_name',v.actor_name,'officer_name',v.officer_name) order by v.revision desc)
       from authority_enrolment_private.visit_events v where v.enrolment_id=p_id),'[]'::jsonb),
   'sources',coalesce((select jsonb_object_agg(r.revision,jsonb_build_object(
      'method',coalesce(o.method,'direct'),'files',(select count(*) from authority_enrolment_private.files f
       where f.enrolment_id=p_id and f.revision=r.revision)+case when receipt.image is null then 0 else 1 end))
      from authority_enrolment_private.review_events r
      left join authority_enrolment_private.evidence_origins o using(enrolment_id,revision)
      left join authority_enrolment_private.submission_receipts receipt using(enrolment_id,revision)
      where r.enrolment_id=p_id and r.data ? 'samples'),'{}'::jsonb)
 );
end $$;
revoke all on function public.authority_case_record(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.authority_case_record(uuid,uuid) to authenticated;
