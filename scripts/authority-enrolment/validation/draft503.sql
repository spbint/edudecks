begin;
set local search_path=authority_enrolment_private,public;
do $$
declare
 guardian uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid(); office uuid:=gen_random_uuid();
 eid uuid:=gen_random_uuid(); org uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid();
 fam uuid:=gen_random_uuid();kid uuid:=gen_random_uuid();sample_id uuid:=gen_random_uuid();ctx jsonb;source_row jsonb;stamp1 uuid; stamp2 uuid; body jsonb:='{"program":"fictional text"}';
begin
 insert into auth.users(id,email,email_confirmed_at) values(guardian,'family@example.invalid',now()),(outsider,'other@example.invalid',now()),(office,'office@example.invalid',now());
 insert into auth.sessions(id,user_id,aal) values(sid,guardian,'aal1'),(outsider,outsider,'aal1');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',guardian,'session_id',sid)::text,true);
 insert into organisations(id,name,verified_at) values(org,'Test office',now());
 insert into enrolments(id,authority_id,learner_label,guardian_email,guardian_user_id,created_by,request_id,claimed_at)
 values(eid,org,'Fictional learner','family@example.invalid',guardian,office,gen_random_uuid(),now());
 insert into family_profiles values(fam,'Test Family');
 insert into family_members values(fam,guardian,'owner');
 insert into learners(id,family_id,first_name,surname,created_by_user_id) values(kid,fam,'Fictional','learner',guardian);
 insert into verified_pairings(enrolment_id,authority_id,guardian_id,family_id,learner_id,verified_at,confirmed_at,verified_by,verification_ref)
 values(eid,org,guardian,fam,kid,now(),now(),office,'local verification');
 insert into family_links(enrolment_id,guardian_id,learner_id,family_id) values(eid,guardian,kid,fam);
 insert into evidence_entries(id,family_id,learner_id,title,what_happened) values(sample_id,fam,kid,'Garden','Measured beans');
 insert into review_events values(eid,1,office,'officer','request','{"focus":"Maths","prompt":"Please share evidence."}',now(),gen_random_uuid());
 set constraints all immediate; set constraints all deferred;
 ctx:=authority_evidence_context(eid)->'token';
 if ctx is null then raise exception 'no verified link';end if;
 source_row:=authority_review_samples(eid,kid)->0;
 body:=jsonb_build_object('chosen',jsonb_build_array(jsonb_build_object('id',sample_id,'title','Garden','body','Edited','observed_on',source_row->>'observed_on','updated_at',source_row->>'updated_at')),'parentNote','Private reflection');
 if has_table_privilege('authenticated','authority_enrolment_private.portfolio_drafts','select') or has_function_privilege('anon','public.authority_portfolio_draft(uuid,text,uuid,jsonb,jsonb)','execute') then raise exception 'grants';end if;
 stamp1:=(authority_portfolio_draft(eid,'save',null,ctx,body)->>'stamp')::uuid;
 if authority_portfolio_draft(eid,'read',null,ctx,'{}')->'body' is distinct from body then raise exception 'read';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',outsider,'session_id',outsider)::text,true);
 begin perform authority_portfolio_draft(eid,'read',null,ctx,'{}');raise exception 'outsider';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',guardian,'session_id',sid)::text,true);
 begin perform authority_portfolio_draft(eid,'save',stamp1,ctx,body||'{"confirm":true}');raise exception 'consent persisted';exception when invalid_parameter_value then null;end;
 begin perform authority_portfolio_draft(eid,'save',stamp1,ctx-'pair',body);raise exception 'token';exception when sqlstate 'PT409' then null;end;
 perform authority_portfolio_draft(eid,'discard',stamp1,ctx,'{}');
 stamp2:=(authority_portfolio_draft(eid,'save',null,ctx,body)->>'stamp')::uuid;
 begin perform authority_portfolio_draft(eid,'save',stamp1,ctx,body);raise exception 'stale';exception when sqlstate 'PT409' then null;end;
 begin perform authority_share_saved_map(eid,stamp1,ctx,gen_random_uuid(),'[]','Test','[]');raise exception 'stale share';exception when sqlstate 'PT409' then null;end;
 perform authority_share_saved_map(eid,stamp2,ctx,gen_random_uuid(),jsonb_build_array(jsonb_build_object('id','e'||sample_id::text,'updatedAt',source_row->>'updated_at')),'Shared text',jsonb_build_array(jsonb_build_object('title','Garden','body','Edited','observed_on',source_row->>'observed_on')));
 if exists(select from portfolio_drafts where enrolment_id=eid) or not exists(select from review_events where enrolment_id=eid and revision=2 and action='submit' and data::text not like '%Private reflection%') then raise exception 'submission or cleanup';end if;
end $$;
rollback;
