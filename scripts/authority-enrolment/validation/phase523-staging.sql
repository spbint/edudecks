-- Staging only. Run the entire transaction together. Simulates database roles, not a browser login.
begin;
do $test$
declare
 u uuid:=gen_random_uuid(); f uuid:=gen_random_uuid(); l uuid:=gen_random_uuid(); e uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid();
begin
 insert into auth.users(id) values(u);
 insert into public.family_profiles(id,created_by_user_id,display_name) values(f,u,'Fictional 5.2.3 rehearsal');
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 insert into public.learners(id,family_id,first_name,created_by_user_id) values(l,f,'Example',u);
 set local role authenticated;
 insert into public.homeschool_goal_cycles(id,family_id,learner_id,goal,title,measure,strategy,started,due,total,baseline,target)
 values(e,f,l,'fictional','Example','Correct responses','Model together',current_date-10,current_date+4,10,2,8);
 begin
  update public.homeschool_goal_cycles set revision=1,checks=jsonb_build_array(jsonb_build_object('date',current_date,'score',11,'note','')) where id=e;
  raise exception 'Score accepted';
 exception when raise_exception then if sqlerrm<>'Invalid follow-up' then raise; end if; end;
 update public.homeschool_goal_cycles set revision=1,checks=jsonb_build_array(jsonb_build_object('date',current_date,'score',8,'note','Independent')) where id=e and revision=0;
 if not found then raise exception 'Update failed'; end if;
 update public.homeschool_goal_cycles set revision=1 where id=e and revision=0;
 if found then raise exception 'Stale update'; end if;
 update public.homeschool_goal_cycles set revision=2,outcome='Complete',reflection='Review next term' where id=e and revision=1;
 if not exists(select from public.homeschool_goal_cycles where id=e and outcome='Complete' and checks->0->>'score'='8') then raise exception 'Review missing'; end if;
 reset role;
 insert into public.family_members(family_id,user_id,role,created_by_user_id) values(f,outsider,'parent',u);
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',outsider::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',outsider,'role','authenticated')::text,true);
 if exists(select from public.homeschool_goal_cycles where id=e) then raise exception 'Owner isolation failed';end if;
 reset role;
end $test$;
select 'cycle, range, concurrency, review, owner isolation passed' as checks;
rollback;
