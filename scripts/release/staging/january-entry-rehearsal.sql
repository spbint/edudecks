-- Isolated staging only. Run the entire transaction including ROLLBACK.
begin;
do $rehearsal$
declare u uuid:=gen_random_uuid();f uuid:=gen_random_uuid();l uuid:=gen_random_uuid();y uuid:=gen_random_uuid(); blocked boolean:=false; e uuid:=gen_random_uuid(); c_id uuid; second_user uuid:=gen_random_uuid(); snapshot jsonb; restored jsonb;
begin
insert into auth.users(id) values(u),(second_user);
perform set_config('request.jwt.claim.sub',u::text,true);
perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
update public.mylearna_runtime_controls set is_enabled=false where control_key='new_family_activation';
set local role authenticated;
begin
insert into public.family_profiles(id,created_by_user_id,display_name) values(f,u,'January rehearsal 1223');
exception when raise_exception then
if sqlerrm not like '%temporarily pausing new family setup%' then raise;end if;
blocked:=true;
end;
if not blocked then raise exception 'Pause did not block setup';end if;
reset role;
update public.mylearna_runtime_controls set is_enabled=true where control_key='new_family_activation';
set local role authenticated;
insert into public.family_profiles(id,created_by_user_id,display_name,country_code,jurisdiction_code,curriculum_framework_id) values(f,u,'January rehearsal 1223','AU','TAS','australian-curriculum-v9');
if not exists(select from public.family_members where user_id=u and family_id=f and role='owner') then raise exception 'Missing owner';end if;
insert into public.learners(id,family_id,first_name,year_level,created_by_user_id) values(l,f,'Example','Year 3',u);
update public.family_profiles set default_learner_id=l where id=f;
insert into public.academic_years(id,family_id,title,starts_on,ends_on,created_by_user_id,time_zone) values(y,f,'2027','2027-01-01','2027-12-31',u,'Australia/Hobart');
insert into public.learning_periods(family_id,academic_year_id,title,period_type,starts_on,ends_on,created_by_user_id) values(f,y,'Fictional term','term','2027-02-01','2027-03-30',u);
insert into public.calendar_items(family_id,learner_id,title,planned_date,created_by_user_id) values(f,l,'Counting','2027-02-01',u) returning id into c_id;
update public.calendar_items set completed_at=now() where id=c_id;
insert into public.evidence_entries(id,family_id,learner_id,calendar_item_id,observed_on,title,what_happened,created_by_user_id,include_in_portfolio,include_in_report)
 values(e,f,l,c_id,'2027-02-01','Fictional observation','Counted ten shells',u,true,true);
insert into public.evidence_entry_followups(evidence_entry_id,observed_on,voice,note)
 values(e,'2027-02-02','learner','I made two groups of five');
insert into public.portfolio_highlights(family_id,learner_id,evidence_entry_id,note,created_by_user_id)
 values(f,l,e,'Fictional portfolio example',u);
update public.evidence_entries set reflection='Retained after recovery' where id=e;
if not exists(select from public.evidence_entries x join public.calendar_items ci on ci.id=x.calendar_item_id join public.portfolio_highlights h on h.evidence_entry_id=x.id join public.evidence_entry_followups n on n.evidence_entry_id=x.id where x.id=e and ci.completed_at is not null and x.include_in_report and x.include_in_portfolio) then raise exception 'Evidence chain incomplete';end if;
begin
 update public.evidence_entries set reflection='Unwanted edit' where id=e;
 if not found then raise exception 'No edit';end if;
 raise exception using errcode='P9011',message='Rehearse transaction recovery';
exception when sqlstate 'P9011' then null;end;
if not exists(select from public.evidence_entries where id=e and reflection='Retained after recovery') then raise exception 'Recovery failed';end if;
reset role;
-- Export and rehydrate only the observation created inside this transaction.
select jsonb_build_object(
 'entry',to_jsonb(x),'note',to_jsonb(n),'highlight',to_jsonb(h)
 ) into snapshot
 from public.evidence_entries x
 join public.evidence_entry_followups n on n.evidence_entry_id=x.id
 join public.portfolio_highlights h on h.evidence_entry_id=x.id
 where x.id=e and x.family_id=f and x.created_by_user_id=u;
if snapshot is null then raise exception 'Missing rehearsal backup';end if;
delete from public.portfolio_highlights where family_id=f and evidence_entry_id=e;
delete from public.evidence_entry_followups where evidence_entry_id=e;
delete from public.evidence_entries where id=e and family_id=f and created_by_user_id=u;
if not found then raise exception 'Expected synthetic observation';end if;
insert into public.evidence_entries select * from jsonb_populate_record(null::public.evidence_entries,snapshot->'entry');
insert into public.evidence_entry_followups select * from jsonb_populate_record(null::public.evidence_entry_followups,snapshot->'note');
insert into public.portfolio_highlights select * from jsonb_populate_record(null::public.portfolio_highlights,snapshot->'highlight');
set local role authenticated;
select jsonb_build_object(
 'entry',to_jsonb(x),'note',to_jsonb(n),'highlight',to_jsonb(h)
 ) into restored
 from public.evidence_entries x
 join public.evidence_entry_followups n on n.evidence_entry_id=x.id
 join public.portfolio_highlights h on h.evidence_entry_id=x.id
 where x.id=e and x.family_id=f and x.created_by_user_id=u;
if restored is distinct from snapshot then raise exception 'Restored evidence differs';end if;
reset role;
perform set_config('request.jwt.claim.sub',second_user::text,true);
perform set_config('request.jwt.claims',jsonb_build_object('sub',second_user,'role','authenticated')::text,true);
set local role authenticated;
if exists(select from public.evidence_entries where id=e) or exists(select from public.learners where id=l) or exists(select from public.portfolio_highlights where family_id=f) or exists(select from public.calendar_items where id=c_id) then raise exception 'Fictional family records visible to unrelated user';end if;
reset role;
perform set_config('request.jwt.claim.sub',u::text,true);
perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
set local role authenticated;
reset role;
update public.mylearna_runtime_controls set is_enabled=false where control_key='new_family_activation';
set local role authenticated;
if not exists(select from public.calendar_items c join public.family_profiles p on p.default_learner_id=c.learner_id join public.learning_periods t on t.family_id=p.id where p.id=f and t.academic_year_id=y) then raise exception 'Access lost after rollback switch'; end if;
reset role;
end $rehearsal$;
select 'passed' family_evidence_recovery_and_isolation;
rollback;
