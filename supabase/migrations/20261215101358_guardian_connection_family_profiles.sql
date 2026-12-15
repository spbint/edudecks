-- Guardian-only connection. No submission, notification, or historical backfill.
create or replace function public.authority_review_connection(p_enrolment_id uuid,
 p_mode text default 'inspect', p_child uuid default null, p_family uuid default null,
 p_first text default null, p_surname text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid := auth.uid();
 label text;
 candidate jsonb;
 linked boolean;
 households jsonb;
 child uuid;
begin
 select btrim(e.learner_label) into label from authority_enrolment_private.enrolments e
 where e.id=p_enrolment_id and e.guardian_user_id=uid and e.closed_at is null and e.claimed_at is not null
 for update;
 if not found or authority_enrolment_private.live_reviewer(p_enrolment_id) is distinct from 'guardian' then
  raise exception using errcode='42501',message='Review unavailable.';
 end if;
 select exists(select from authority_enrolment_private.family_links where enrolment_id=p_enrolment_id) into linked;
 select coalesce(jsonb_agg(jsonb_build_object('id',f.id,'name',coalesce(nullif(btrim(f.display_name),''),'Homeschool family'))),'[]') into households
 from public.family_profiles f join public.family_members m on m.family_id=f.id
 where m.user_id=uid and m.role in ('owner','parent');
 candidate:=public.authority_review_learners(p_enrolment_id)->0;
 if candidate is not null then
   select candidate||jsonb_build_object('family',coalesce(nullif(btrim(f.display_name),''),'Homeschool family')) into candidate
    from public.learners l join public.family_profiles f on f.id=l.family_id
    where l.id=(candidate->>'id')::uuid;
 end if;
 if p_mode='inspect' then
  return jsonb_build_object('linked',linked,'candidate',candidate,'families',households);
 end if;
 if p_mode='connect' and p_child is not null and p_child::text=candidate->>'id' then
  child:=p_child;
 elsif p_mode='create' and not linked and candidate is null and p_family is not null
   and length(btrim(p_first)) between 1 and 80 and length(btrim(p_surname)) between 1 and 80
   and lower(btrim(p_first)||' '||btrim(p_surname))=lower(label) then
  perform 1 from public.family_members where family_id=p_family and user_id=uid and role in ('owner','parent') for update;
  if not found then raise exception using errcode='42501',message='Family unavailable.'; end if;
  if exists(select from public.learners l join public.family_members m using(family_id)
    where m.user_id=uid and m.role in ('owner','parent') and lower(btrim(l.first_name))=lower(btrim(p_first))
    and (nullif(btrim(l.surname),'') is null or lower(btrim(l.surname))=lower(btrim(p_surname)))) then
   raise exception using errcode='PT409',message='Check existing profiles.';
  end if;
  insert into public.learners(family_id,first_name,surname,created_by_user_id)
   values(p_family,btrim(p_first),btrim(p_surname),uid) returning id into child;
 else
  raise exception using errcode='PT409',message='Check the matching learner.';
 end if;
 perform authority_enrolment_private.confirm_child(p_enrolment_id,child);
 return jsonb_build_object('linked',true);
end $$;
revoke all on function public.authority_review_connection(uuid,text,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.authority_review_connection(uuid,text,uuid,uuid,text,text) to authenticated;
