-- Staging only. Run the entire transaction together. Simulates database roles, not a browser login.
begin;
do $test$
declare
 u uuid:=gen_random_uuid(); f uuid:=gen_random_uuid(); l uuid:=gen_random_uuid(); e uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid();
 period_id uuid; rep uuid; cal uuid; prog uuid; path text; pdf record; sub_id uuid; second_family uuid:=gen_random_uuid();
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
 insert into public.programs(family_id,title,created_by_user_id) values(f,'Fraction games',u) returning id into prog;
 insert into public.calendar_items(family_id,learner_id,program_id,title,planned_date,created_by_user_id) values(f,l,prog,'Share counters',current_date,u) returning id into cal;
 update public.evidence_entries set calendar_item_id=cal,program_id=prog where id=e;
 insert into public.portfolio_highlights(family_id,learner_id,evidence_entry_id,note,created_by_user_id) values(f,l,e,'First sample',u);
 insert into public.assessment_skill_statuses(family_id,learner_id,subject_key,skill_key,stage_key,status,created_by_user_id) values(f,l,'mathematics','fractions','Middle Primary','Developing',u);
 insert into public.family_resources(family_id,resource_type,name,reference_text,created_by_user_id) values(f,'reference','Counter kit','Packet A',u);
 insert into public.reporting_periods(family_id,learner_id,title,starts_on,ends_on,created_by_user_id) values(f,l,'Trial',current_date-20,current_date,u) returning id into period_id;
 insert into public.reports(family_id,learner_id,reporting_period_id,title,created_by_user_id) values(f,l,period_id,'Fictional draft',u) returning id into rep;
 insert into public.report_sections(report_id,family_id,learner_id,section_key,heading,content,created_by_user_id) values(rep,f,l,'maths','Fractions','Shared counters',u);
 if not exists(select from public.report_sections s join public.reports r on s.report_id=r.id join public.evidence_entries a on a.learner_id=r.learner_id join public.portfolio_highlights h on h.evidence_entry_id=a.id join public.calendar_items c on a.calendar_item_id=c.id join public.programs p on p.id=c.program_id where a.id=e and r.id=rep and r.status='draft' and h.note='First sample' and p.id=prog) then raise exception 'Connected journey missing';end if;
 if not exists(select from public.assessment_skill_statuses where learner_id=l and status='Developing') or not exists(select from public.family_resources where family_id=f and reference_text='Packet A') then raise exception 'Assessment or resource missing';end if;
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
 if exists(select from public.reports where id=rep) or exists(select from public.report_sections where report_id=rep) or exists(select from public.programs where id=prog) or exists(select from public.calendar_items where id=cal) or exists(select from public.portfolio_highlights where family_id=f) or exists(select from public.assessment_skill_statuses where family_id=f) or exists(select from public.family_resources where family_id=f) then raise exception 'Shared household data';end if;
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
select 'program, calendar, portfolio, skills, resources, draft report, report selection, photo and PDF reservation and release, calendar revocation and two-household isolation passed' checks;
rollback;