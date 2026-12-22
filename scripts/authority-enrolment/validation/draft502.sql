begin;
set local search_path=authority_enrolment_private,public;
do $$
declare
 guardian uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid(); office uuid:=gen_random_uuid();
 eid uuid:=gen_random_uuid(); org uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid();
 stamp1 uuid; stamp2 uuid; body jsonb:='{"program":"fictional text"}';
begin
 insert into auth.users(id,email,email_confirmed_at) values(guardian,'family@example.invalid',now()),(outsider,'other@example.invalid',now()),(office,'office@example.invalid',now());
 insert into auth.sessions(id,user_id,aal) values(sid,guardian,'aal1'),(outsider,outsider,'aal1');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',guardian,'session_id',sid)::text,true);
 insert into organisations(id,name,verified_at) values(org,'Test office',now());
 insert into enrolments(id,authority_id,learner_label,guardian_email,guardian_user_id,created_by,request_id,claimed_at)
 values(eid,org,'Fictional learner','family@example.invalid',guardian,office,gen_random_uuid(),now());
 insert into tas_pilot(enrolment_id,council_id,enabled,fictional) values(eid,outsider,true,true);
 if has_table_privilege('authenticated','authority_enrolment_private.tas_family_drafts','select') or has_function_privilege('anon','public.authority_tas_family_draft(uuid,text,integer,text,uuid,jsonb)','execute') then raise exception 'grants';end if;
 stamp1:=(authority_tas_family_draft(eid,'save',0,'apply',null,body)->>'stamp')::uuid;
 if authority_tas_family_draft(eid,'read',0,'apply',null,'{}')->'values' is distinct from body or exists(select from tas_events where enrolment_id=eid) then raise exception 'draft leaked';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',outsider,'session_id',outsider)::text,true);
 begin perform authority_tas_family_draft(eid,'read',0,'apply',null,'{}');raise exception 'other actor';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',guardian,'session_id',sid)::text,true);
 begin perform authority_tas_family_draft(eid,'save',0,'apply',stamp1,'{"consent":"yes"}');raise exception 'unexpected field';exception when invalid_parameter_value then null;end;
 stamp2:=(authority_tas_family_draft(eid,'save',0,'apply',stamp1,body)->>'stamp')::uuid;
 begin perform authority_tas_family_draft(eid,'discard',0,'apply',stamp1,'{}');raise exception 'stale discard';exception when sqlstate 'PT409' then null;end;
 begin perform authority_tas_family_draft(eid,'save',0,'apply',stamp1,body);raise exception 'stale write';exception when sqlstate 'PT409' then null;end;
 begin perform authority_tas_family_draft(eid,'submit',0,'apply',stamp1,body);raise exception 'stale submit';exception when sqlstate 'PT409' then null;end;
 perform authority_tas_family_draft(eid,'discard',0,'apply',stamp2,'{}');
 stamp1:=(authority_tas_family_draft(eid,'save',0,'apply',null,body)->>'stamp')::uuid;
 perform authority_tas_family_draft(eid,'submit',0,'apply',stamp1,body||'{"educators":"Example","period":"2027","background":"Example"}'::jsonb);
 if exists(select from tas_family_drafts where enrolment_id=eid) or (select count(*) from tas_events where enrolment_id=eid)<>1 then raise exception 'cleanup';end if;
end $$;
rollback;
