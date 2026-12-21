-- Disposable PostgreSQL only. Fixture identities, no external services. Always roll back.
begin;
set local search_path=authority_enrolment_private,pg_catalog;
create temp table rehearsal_baseline as select
 (select count(*) from release_decisions) decisions,
 (select count(*) from regulatory_reviews) reviews,
 (select count(*) from provision_attestations) entries;
savepoint fixtures;
do $exercise$
declare
 org uuid:=gen_random_uuid(); other_org uuid:=gen_random_uuid();
 actors uuid[]:=array[gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid()];
 run bigint; request jsonb; report jsonb; a jsonb; payload jsonb; who int; region_id text; ctx jsonb; doc jsonb;
begin
 insert into organisations(id,name,verified_at) values(org,'Fictional dry run',now()),(other_org,'Separate fixture',now());
 for who in 1..4 loop
  insert into auth.users(id,email,email_confirmed_at) values(actors[who],actors[who]::text||'@example.invalid',now());
  insert into auth.sessions(id,user_id,aal) values(actors[who],actors[who],'aal2');
  insert into staff(authority_id,user_id,is_registrar) values(org,actors[who],who<>4);
 end loop;
 report:=regulatory_register(org);
 if has_table_privilege('authenticated','release_decisions','insert') or has_table_privilege('anon','release_decisions','select')
 or has_function_privilege('authenticated','regulatory_register_p12(uuid)','execute') then raise exception 'Private release data exposed';end if;
 if jsonb_array_length(report)<>63 or exists(select from jsonb_array_elements(report) x
 where x#>>'{audit,enforceable}' is distinct from 'false' or x#>>'{audit,signed}' is distinct from 'false')
 then raise exception 'Unexpected baseline';end if;
 foreach region_id in array array['US-AL','US-NY','US-WI'] loop
  select x->'audit' into strict a from jsonb_array_elements(report) x where x->>'jurisdiction'=region_id;
  if not report @> jsonb_build_array(jsonb_build_object('jurisdiction',region_id,'release',
    '{"state":"Quarantined","canStage":false,"blocker":"Primary evidence outstanding"}'::jsonb))
  then raise exception 'Primary hold missing %',region_id;end if;
  if coalesce(a#>>'{checkpoint,currency,gapReview}','') not like 'Open%' or a->'holds'='[]'
  then raise exception 'Missing hold %',region_id;end if;
 end loop;
 select x->'audit' into strict a from jsonb_array_elements(report) x where x->>'jurisdiction'='US-IN';
 insert into watch_runs(receipt) values(sha256(uuid_send(org))) returning id into run;
 insert into watch_log(run_id,jurisdiction,source_id,version,outcome)
 select run,'US-IN',r->>'id',(r->>'version')::int,'baseline' from jsonb_array_elements(a->'refs') r;
 select x->'audit' into strict a from jsonb_array_elements(regulatory_register(org)) x where x->>'jurisdiction'='US-IN';
 doc:='{"kind":"primary","url":"https://example.invalid/test","citation":"Fixture only","edition":"Test edition","starts":"2000-01-01","historyUrl":"https://example.invalid/history","amendment":"Fixture only transition and amendments reviewed","dateProof":"Synthetic commencement fixture","exceptions":"Synthetic exception fixture","read":true}';
 insert into provision_attestations(authority_id,region,rule_id,actor,basis,entry)
 select org,'US-IN',k,actors[3],a->>'basis',doc||jsonb_build_object('id',k,'scope','Isolated synthetic evidence to exercise the registrar workflow.')
 from jsonb_object_keys(a->'dossier') k;
 select x->'audit' into strict a from jsonb_array_elements(regulatory_register(org)) x where x->>'jurisdiction'='US-IN';
 payload:=jsonb_build_object('region','US-IN','stamp',a->'stamp','seq',0,'note','Synthetic review of the isolated test dossier scope and exceptions only.','decision','review',
 'checks','{"sources":true,"dates":true,"scope":true,"exceptions":true,"controls":true}'::jsonb);
 set local role authenticated;
 for who in 1..4 loop
  ctx:=jsonb_build_object('sub',actors[who],'session_id',actors[who],'aal','aal2');
  perform set_config('request.jwt.claims',ctx::text,true);
  if who=1 then
   begin perform public.authority_knowledge(other_org,jsonb_build_object('audit',payload));raise exception 'Wrong authority';exception when insufficient_privilege then null;end;
   perform set_config('request.jwt.claims',(ctx||'{"aal":"aal1"}')::text,true);
   begin perform public.authority_knowledge(org,jsonb_build_object('audit',payload));raise exception 'MFA missing';exception when insufficient_privilege then null;end;
   perform set_config('request.jwt.claims',ctx::text,true);
   report:=public.authority_knowledge(org,jsonb_build_object('audit',payload));
   if not report @> '[{"jurisdiction":"US-IN","audit":{"stage":"Second review","signed":false,"enforceable":false}}]' then raise exception 'First review state';end if;
   payload:=payload||'{"seq":1,"decision":"confirm"}';
  end if;
  if who<>2 then
   begin perform public.authority_knowledge(org,jsonb_build_object('audit',payload));raise exception 'Ineligible reviewer %',who;exception when insufficient_privilege then null;end;
  end if;
 end loop;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',actors[2],'session_id',actors[2],'aal','aal2')::text,true);
 report:=public.authority_knowledge(org,jsonb_build_object('audit',payload));
 if not report @> '[{"jurisdiction":"US-IN","audit":{"stage":"Peer reviewed","signed":true,"enforceable":false}}]'
 or exists(select from jsonb_array_elements(report) x where x#>>'{audit,enforceable}' is distinct from 'false')
 then raise exception 'Review must remain advisory';end if;
 begin perform public.authority_knowledge(org,jsonb_build_object('audit',payload));raise exception 'Replay';exception when sqlstate 'PT409' then null;end;
 select x->'audit' into strict a from jsonb_array_elements(report) x where x->>'jurisdiction'='US-IN';
 if not report @> '[{"jurisdiction":"US-IN","release":{"state":"Eligible","canStage":true}}]' then
 raise exception 'Eligibility %',(select x->'release' from jsonb_array_elements(report) x where x->>'jurisdiction'='US-IN'); end if;
 request:=jsonb_build_object('region','US-IN','seq',a->'seq','stamp',a->'stamp','revision',a->'revision',
 'event',0,'operation','stage','reason','Fictional isolated release rehearsal only.');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',actors[1],'session_id',actors[1],'aal','aal2')::text,true);
 begin perform public.authority_knowledge(org,jsonb_build_object('release',request));raise exception 'First reviewer staged';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',actors[2],'session_id',actors[2],'aal','aal2')::text,true);
 select x->'audit' into strict a from jsonb_array_elements(report) x where x->>'jurisdiction'='US-NY';
 begin perform public.authority_knowledge(org,jsonb_build_object('release',request||jsonb_build_object(
  'region','US-NY','seq',a->'seq','stamp',a->'stamp','revision',a->'revision')));
 raise exception 'Unresolved jurisdiction staged';exception when insufficient_privilege then null;end;
 begin perform public.authority_knowledge(org,jsonb_build_object('release',request||'{"revision":2}'));
 raise exception 'Revision mismatch';exception when sqlstate 'PT409' then null;end;
 begin perform public.authority_knowledge(org,jsonb_build_object('release',request||'{"operation":"publish"}'));
 raise exception 'Publication accepted';exception when invalid_parameter_value then null;end;
 report:=public.authority_knowledge(org,jsonb_build_object('release',request));
 select x->'audit' into strict a from jsonb_array_elements(report) x where x->>'jurisdiction'='US-IN';
 if not report @> '[{"jurisdiction":"US-IN","release":{"state":"Staged"},"audit":{"enforceable":false}}]'
 or (select count(*) from jsonb_array_elements(report) x where x#>>'{release,state}'='Quarantined')<>62
 then raise exception 'Isolation';end if;
 begin perform public.authority_knowledge(org,jsonb_build_object('release',request));raise exception 'Replayed release';exception when sqlstate 'PT409' then null;end;
 report:=public.authority_knowledge(org,jsonb_build_object('release',request||'{"event":1,"operation":"withdraw"}'));
 if not report @> '[{"jurisdiction":"US-IN","release":{"state":"Withdrawn","event":2}}]' then raise exception 'Withdrawal';end if;
 perform public.authority_knowledge(org,jsonb_build_object('release',request||'{"event":2}'));
 reset role;
 insert into watch_runs(receipt) values(sha256(uuid_send(other_org))) returning id into run;
 insert into watch_log(run_id,jurisdiction,source_id,version,outcome)
 select run,'US-IN',r->>'id',(r->>'version')::int,'changed' from jsonb_array_elements(a->'refs') r;
 if not regulatory_register(org) @> '[{"jurisdiction":"US-IN","release":{"state":"Quarantined","canStage":false}}]'
 or exists(select from release_decisions where authority_id=other_org) then raise exception 'Stale or leaked decision';end if;
 begin delete from release_decisions where authority_id=org;raise exception 'Mutable decision';exception when sqlstate 'PT409' then null;end;
 if (select count(distinct reviewer) from regulatory_reviews where authority_id=org)<>2 then raise exception 'Reviewer identity';end if;
 if exists(select from regulatory_reviews where authority_id=other_org) then raise exception 'Authority isolation';end if;
end $exercise$;
rollback to fixtures;
do $verify$
begin
 if (select count(*) from release_decisions)<>(select decisions from rehearsal_baseline)
 or (select count(*) from regulatory_reviews)<>(select reviews from rehearsal_baseline)
 or (select count(*) from provision_attestations)<>(select entries from rehearsal_baseline)
 then raise exception 'Fixture records survived rollback';end if;
end $verify$;
rollback;

