-- Isolated staging only. Run the entire transaction including ROLLBACK.
begin;
do $rehearsal$
declare u uuid:=gen_random_uuid();f uuid:=gen_random_uuid();l uuid:=gen_random_uuid();y uuid:=gen_random_uuid(); blocked boolean:=false;
begin
insert into auth.users(id) values(u);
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
insert into public.calendar_items(family_id,learner_id,title,planned_date,created_by_user_id) values(f,l,'Counting','2027-02-01',u);
reset role;
update public.mylearna_runtime_controls set is_enabled=false where control_key='new_family_activation';
set local role authenticated;
if not exists(select from public.calendar_items c join public.family_profiles p on p.default_learner_id=c.learner_id join public.learning_periods t on t.family_id=p.id where p.id=f and t.academic_year_id=y) then raise exception 'Access lost after rollback switch'; end if;
reset role;
end $rehearsal$;
select 'passed' pause_open_and_reclose;
rollback;
