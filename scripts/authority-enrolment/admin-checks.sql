-- Included by admin-fixture.mjs after loading the migration.
do $test$
declare
 org uuid:=(select id from organisations); other uuid:=gen_random_uuid();
 boss uuid:=gen_random_uuid(); worker uuid:=gen_random_uuid(); dest uuid:=gen_random_uuid();
 current_case uuid:=(select id from enrolments); unit uuid; r jsonb; token jsonb;
begin
 insert into organisations(id,verified_at) values(other,now());
 insert into auth.users(id,email_confirmed_at,email) values(boss,now(),'admin@example.invalid'),(worker,now(),'desk@example.invalid'),(dest,now(),'next@example.invalid');
 insert into auth.mfa_factors values(worker,'verified'),(dest,'verified');
 insert into staff(authority_id,user_id,active,is_registrar,manages_staff) values(org,boss,true,true,true),(org,dest,true,false,false);
 perform set_config('fixture.actor',boss::text,true);
 if jsonb_array_length(public.authority_admin_offices())<>1 then raise exception 'Office list'; end if;
 begin perform public.authority_administration(other); raise exception 'Wrong authority'; exception when insufficient_privilege then null; end;
 perform set_config('fixture.live','no',true);
 begin perform public.authority_administration(org); raise exception 'Missing MFA'; exception when insufficient_privilege then null; end;
 perform set_config('fixture.live','yes',true);
 r:=public.authority_administration(org);
 token:=jsonb_build_object('version',r->'version','region','North','department','Home education');
 r:=public.authority_administration(org,'team',token);
 unit:=(r->'teams'->0->>'id')::uuid;
 begin perform public.authority_administration(org,'team',token);raise exception 'Replay';exception when sqlstate 'PT409' then null;end;
 token:=jsonb_build_object('version',r->'version','team',unit,'user',worker,'role','supervisor');
 begin perform public.authority_administration(org,'activate',token);raise exception 'Missing clearance';exception when insufficient_privilege then null;end;
 insert into staff_clearances values(org,worker,boss,now()+interval '1 day');
 begin perform public.authority_administration(org,'activate',token);raise exception 'Own approval';exception when insufficient_privilege then null;end;
 update staff_clearances set approved_by=dest;
 r:=public.authority_administration(org,'activate',token);
 if exists(select from staff_clearances) then raise exception 'Consumed clearance'; end if;
 update enrolments set assigned_officer_id=worker,assignment_revision=1;
 insert into plans(id,enrolment_id) values(gen_random_uuid(),current_case);
 perform set_config('fixture.actor',worker::text,true);
 if public.authority_administration(org) is distinct from '{"scope":"team","region":"North","department":"Home education","open":1,"staff":1,"handover":0}'::jsonb then raise exception 'Supervisor scope';end if;
 begin perform public.authority_administration(org,'team',token);raise exception 'Supervisor write';exception when insufficient_privilege then null;end;
 begin perform public.authority_review_planning(current_case,'template','{}');raise exception 'Old publication route';exception when insufficient_privilege then null;end;
 perform set_config('fixture.actor',boss::text,true);
 r:=public.authority_administration(org,'publish',jsonb_build_object('version',r->'version','jurisdiction','North 1','focus','Reading','prompt','Two examples'));
 if jsonb_array_length(r->'policies')<>1 then raise exception 'Policy'; end if;
 token:=jsonb_build_object('version',r->'version','user',worker,'to',dest,'count',1,'batch',encode(sha256(convert_to(current_case::text||':1;','UTF8')),'hex'));
 begin perform public.authority_administration(org,'suspend',token||jsonb_build_object('user',boss));raise exception 'Self';exception when insufficient_privilege then null;end;
 insert into review_holds(enrolment_id,reason) values(current_case,'fixture');
 begin perform public.authority_administration(org,'handover',token);raise exception 'Hold';exception when insufficient_privilege then null;end;
 if not exists(select from staff where user_id=worker and active) then raise exception 'Partial change';end if;
 r:=public.authority_administration(org,'suspend',token);
 perform set_config('fixture.actor',worker::text,true);
 begin perform public.authority_administration(org);raise exception 'Suspended';exception when insufficient_privilege then null;end;
 perform set_config('fixture.actor',boss::text,true);
 delete from review_holds;
 token:=token||jsonb_build_object('version',r->'version');
 begin perform public.authority_administration(org,'handover',token||'{"count":2}');raise exception 'Stale assignment';exception when sqlstate 'PT409' then null;end;
 begin perform public.authority_administration(org,'handover',token||'{"batch":"old"}');raise exception 'Changed case';exception when sqlstate 'PT409' then null;end;
 if exists(select from assignment_events) then raise exception 'Partial transfer';end if;
 r:=public.authority_administration(org,'handover',token);
 if r->>'moved'<>'1' or r->>'pending'<>'1' or not exists(select from enrolments where assigned_officer_id=dest and assignment_revision=2)
  or not exists(select from assignment_events where previous_officer_id=worker and new_officer_id=dest) then raise exception 'Transfer'; end if;
 begin delete from admin_history; raise exception 'Mutable audit'; exception when sqlstate 'PT409' then null; end;
 if has_table_privilege('authenticated','admin_history','select') or has_function_privilege('anon','public.authority_administration(uuid,text,jsonb)','execute') then raise exception 'Privilege';end if;
end $test$;
