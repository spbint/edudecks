-- Staging only. Run the entire transaction together. Simulates database roles, not a browser login.
begin;
do $test$
declare
 u uuid:=gen_random_uuid(); f uuid:=gen_random_uuid(); l uuid:=gen_random_uuid(); e uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid();
begin
 insert into public.family_profiles(id,created_by_user_id,display_name) values(f,u,'Fictional 5.2 rehearsal');
 insert into public.learners(id,family_id,first_name,created_by_user_id) values(l,f,'Example',u);
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 set local role authenticated;
 insert into public.evidence_entries(id,family_id,learner_id,capture_source,observed_on,title,what_happened,curriculum_node_ids,include_in_portfolio,include_in_report,created_by_user_id)
 values(e,f,l,'my_pathways',current_date,'Example','Shared counters','["pathway-source:my-pathways"]',true,false,u);
 insert into public.evidence_entry_learner_links(family_id,evidence_entry_id,learner_id,created_by_user_id) values(f,e,l,u) on conflict(evidence_entry_id,learner_id) do nothing;
 if (select count(*) from public.evidence_entries a join public.evidence_entry_learner_links b on b.evidence_entry_id=a.id where a.id=e and a.family_id=f and b.learner_id=l and a.include_in_portfolio and not a.include_in_report and a.what_happened='Shared counters')<>1 then raise exception 'readback failed';end if;
 perform set_config('request.jwt.claim.sub',outsider::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',outsider,'role','authenticated')::text,true);
 if exists(select from public.evidence_entries where id=e) or exists(select from public.evidence_entry_learner_links where evidence_entry_id=e) then raise exception 'unexpected visibility';end if;
 reset role;
end $test$;
select 'fictional owner save, link, readback and nonmember isolation passed' as checks;
rollback;
