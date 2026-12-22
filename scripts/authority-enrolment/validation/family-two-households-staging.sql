-- Staging only. Run the entire transaction together. Simulates database roles, not a browser login.
begin;
do $test$
declare
 u uuid:=gen_random_uuid(); f uuid:=gen_random_uuid(); l uuid:=gen_random_uuid(); e uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid();
 path text; pdf record; sub_id uuid; second_family uuid:=gen_random_uuid();
begin
 insert into auth.users(id) values(u),(outsider);
 insert into public.family_profiles(id,created_by_user_id,display_name) values(second_family,outsider,'Fictional second household');
 insert into public.family_profiles(id,created_by_user_id,display_name) values(f,u,'Fictional 5.2 rehearsal');
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 insert into public.learners(id,family_id,first_name,created_by_user_id) values(l,f,'Example',u);
 insert into public.academic_years(family_id,title,starts_on,ends_on,created_by_user_id) values(f,'Fictional learning year',current_date-90,current_date+90,u);
 set local role authenticated;
 insert into public.evidence_entries(id,family_id,learner_id,capture_source,observed_on,title,what_happened,curriculum_node_ids,include_in_portfolio,include_in_report,created_by_user_id)
 values(e,f,l,'my_pathways',current_date,'Example','Shared counters','["pathway-source:my-pathways"]',true,false,u);
 insert into public.evidence_entry_learner_links(family_id,evidence_entry_id,learner_id,created_by_user_id) values(f,e,l,u) on conflict(evidence_entry_id,learner_id) do nothing;
 if (select count(*) from public.evidence_entries a join public.evidence_entry_learner_links b on b.evidence_entry_id=a.id where a.id=e and a.family_id=f and b.learner_id=l and a.include_in_portfolio and not a.include_in_report and a.what_happened='Shared counters')<>1 then raise exception 'readback failed';end if;
 path:=format('family/%s/learner/%s/evidence/%s/example.jpg',f,l,e);
 perform public.mylearna_reserve_evidence_attachment_upload(f,l,e,path,1024);
 if public.mylearna_evidence_attachment_upload_reserved(path) is not true then raise exception 'No photo reservation';end if;
 select * into strict pdf from public.mylearna_reserve_resource_file_upload(f,null,'example.pdf','application/pdf',1024);
 if public.mylearna_resource_file_upload_reserved(pdf.object_path) is not true then raise exception 'No PDF reservation';end if;
 insert into public.calendar_feed_subscriptions(family_id,created_by_user_id,token_hash) values(f,u,repeat('a',64)) returning id into sub_id;
 update public.evidence_entries set include_in_report=true where id=e;
 if not exists(select 1 from public.evidence_entries where id=e and include_in_report) then raise exception 'Report toggle';end if;
 perform set_config('request.jwt.claim.sub',outsider::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',outsider,'role','authenticated')::text,true);
 if not exists(select from public.family_profiles where id=second_family) then raise exception 'Household B unavailable';end if;
 if exists(select from public.evidence_entries where id=e) or exists(select from public.calendar_feed_subscriptions where id=sub_id) or public.mylearna_resource_file_upload_reserved(pdf.object_path) or public.mylearna_evidence_attachment_upload_reserved(path) then raise exception 'Household isolation';end if;
 update public.calendar_feed_subscriptions set status='revoked',revoked_at=now() where id=sub_id;
 if found then raise exception 'Wrong household revoked feed';end if;
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 update public.calendar_feed_subscriptions set status='revoked',revoked_at=now() where id=sub_id and status='active';
 if not found or exists(select from public.calendar_feed_subscriptions where id=sub_id and status='active') then raise exception 'Revocation failed';end if;
 perform public.mylearna_release_resource_file_upload(pdf.reservation_id);
 perform public.mylearna_release_evidence_attachment_reservation(path);
 if public.mylearna_resource_file_upload_reserved(pdf.object_path) or public.mylearna_evidence_attachment_upload_reserved(path) then raise exception 'Reservation not released';end if;
 reset role;
end $test$;
select 'report selection, photo and PDF reservation and release, calendar revocation and two-household isolation passed' checks;
rollback;