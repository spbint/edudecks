begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare org uuid:=gen_random_uuid(); other_org uuid:=gen_random_uuid(); first_actor uuid:=gen_random_uuid(); second_actor uuid:=gen_random_uuid();
 contributor uuid:=gen_random_uuid(); doc jsonb; key_id text; data jsonb; a jsonb; payload jsonb; j jsonb; p record; r jsonb; n bigint; d date; overrides jsonb;
begin
 insert into organisations(id,name) values(org,'Assurance A'),(other_org,'Assurance B');
 if has_function_privilege('authenticated','record_regulatory(uuid,uuid,jsonb)','execute')
 or has_function_privilege('anon','public.authority_knowledge(uuid,jsonb)','execute')
 or has_function_privilege('authenticated','regulatory_register(uuid)','execute')
 or has_table_privilege('authenticated','regulatory_reviews','select') then raise exception 'Private access';end if;
 data:=regulatory_register(org);
 if has_table_privilege('authenticated','provision_attestations','insert') or has_table_privilege('anon','provision_attestations','select')
 or (select count(*) from jsonb_array_elements(data) x,jsonb_object_keys(x#>'{audit,dossier}'))<>460 then raise exception 'Evidence inventory';end if;
 if jsonb_array_length(data)<>63 or (select sum(jsonb_array_length(v#>'{audit,refs}')) from jsonb_array_elements(data) v)<>118
 or exists(select from jsonb_array_elements(data) v where v#>>'{audit,enforceable}' is distinct from 'false'
   or v#>>'{audit,violations}' is distinct from '0' or v#>>'{audit,unmapped}' is distinct from '0'
   or v#>>'{audit,focus}' is null or v#>>'{audit,stage}'='Peer reviewed')
 then raise exception 'Register incomplete';end if;
 for p in select * from preview_packs where profile<>'EXAMPLE' loop
  d:=greatest(p.valid_from,date '2026-12-21');
  select coalesce(jsonb_object_agg(x->>'id',true),'{}') into overrides from jsonb_array_elements(p.rules) x where x->>'mode'='local';
  j:=evaluate_pack(p.profile,p.revision,d,jsonb_build_object('local',overrides));
  for r in select value from jsonb_array_elements(p.rules) where value->>'mode'<>'local' loop
   begin perform evaluate_pack(p.profile,p.revision,d,jsonb_build_object('local',jsonb_build_object(r->>'id',false)));
    raise exception 'Unlocked % %',p.profile,r->>'id'; exception when insufficient_privilege then null; end;
  end loop;
  if p.profile<>'AU-VIC' then
   begin perform pathway_slot(p.profile,'area',(pathway_areas())[1],null);
   raise exception 'Victorian pathway leaked';exception when invalid_parameter_value then null;end;
  end if;
 end loop;
 j:=harmonise(org,'{"profiles":["US-AL","US-TN","US-IA"],"fullYear":true,"facts":{"al_route":1,"tn_route":1,"grade":5}}');
 if j->'benchmarks'<>'[]' or j->>'enforceable'<>'false' then raise exception 'Invented quantity';end if;
 select x->'audit' into a from jsonb_array_elements(data) x where x->>'jurisdiction'='US-IN';
 payload:=jsonb_build_object('region','US-IN','stamp',a->'stamp','seq',0,'note','Section reference and dates checked in test only','decision','review');
 begin perform record_regulatory(org,first_actor,payload);raise exception 'Unchecked';exception when insufficient_privilege then null;end;
 payload:=payload||'{"checks":{"sources":true,"dates":true,"scope":true,"exceptions":true,"controls":true}}';
 insert into legislative_events(authority_id,seq,actor,operation,jurisdiction,source_id,version)
 values(org,1,first_actor,'flag','AU-TAS','AU-TAS-1',1);
 select x->'audit' into a from jsonb_array_elements(regulatory_register(org)) x where x->>'jurisdiction'='AU-TAS';
 begin perform record_regulatory(org,first_actor,payload||jsonb_build_object('region','AU-TAS','stamp',a->'stamp'));
 raise exception 'Scope hold bypass';exception when insufficient_privilege then null;end;
 begin perform record_regulatory(org,first_actor,payload);raise exception 'No evidence';exception when insufficient_privilege then null;end;
 doc:='{"kind":"primary","url":"https://example.invalid/test","citation":"Fixture section","edition":"Test edition","starts":"2000-01-01","historyUrl":"https://example.invalid/versions","amendment":"Test only transition and amendments reviewed","dateProof":"Synthetic commencement fixture","exceptions":"Synthetic exception fixture","read":true}';
 select x->'audit' into a from jsonb_array_elements(regulatory_register(org)) x where x->>'jurisdiction'='US-IN';
 begin perform record_regulatory(org,contributor,payload||jsonb_build_object('decision','attest','entry',(doc-array['starts','url'])||'{"id":"term","kind":"policy"}'));
 raise exception 'Policy bypass';exception when insufficient_privilege then null;end;
 begin perform record_regulatory(org,contributor,payload||jsonb_build_object('decision','attest','entry',(doc-'historyUrl')||'{"id":"term"}'::jsonb));
 raise exception 'No history citation';exception when invalid_parameter_value then null;end;
 begin perform record_regulatory(org,contributor,payload||jsonb_build_object('decision','attest','entry',(doc-'amendment')||'{"id":"term"}'::jsonb));
 raise exception 'No transition explanation';exception when invalid_parameter_value then null;end;
 for key_id in select unnest(array['2000-01-01','2999-01-01']) loop
  perform record_regulatory(org,contributor,payload||jsonb_build_object('decision','attest','entry',doc||jsonb_build_object('id','term','starts',key_id,'ends',key_id)));
  select x->'audit' into a from jsonb_array_elements(regulatory_register(org)) x where x->>'jurisdiction'='US-IN';
  if a#>>'{dossier,term,ready}' is distinct from 'false' then raise exception 'Inactive date window';end if;
  payload:=payload||jsonb_build_object('stamp',a->'stamp');
 end loop;
 for key_id in select jsonb_object_keys(a->'dossier') loop
  perform record_regulatory(org,contributor,payload||jsonb_build_object('decision','attest','entry',doc||jsonb_build_object('id',key_id)));
  select x->'audit' into a from jsonb_array_elements(regulatory_register(org)) x where x->>'jurisdiction'='US-IN';
  payload:=payload||jsonb_build_object('stamp',a->'stamp');
 end loop;
 begin delete from provision_attestations where authority_id=org;raise exception 'Mutable evidence';exception when sqlstate 'PT409' then null;end;
 perform record_regulatory(org,first_actor,payload);
 begin perform record_regulatory(org,second_actor,payload);raise exception 'Replay';exception when sqlstate 'PT409' then null;end;
 payload:=payload||'{"seq":1,"decision":"confirm"}';
 begin perform record_regulatory(org,first_actor,payload);raise exception 'Self confirmation';exception when insufficient_privilege then null;end;
 begin perform record_regulatory(org,contributor,payload);raise exception 'Contributor signoff';exception when insufficient_privilege then null;end;
 perform record_regulatory(org,second_actor,payload);
 if not regulatory_register(org) @> '[{"jurisdiction":"US-IN","audit":{"stage":"Peer reviewed","signed":true,"enforceable":false}}]'
 or regulatory_register(other_org) @> '[{"audit":{"stage":"Peer reviewed"}}]' then raise exception 'Review scope';end if;
 -- Fictional closed-loop test of a flagged finding. Nothing persists.
 select x->'audit' into a from jsonb_array_elements(regulatory_register(org)) x where x->>'jurisdiction'='US-GA';
 payload:=jsonb_build_object('region','US-GA','seq',0,'stamp',a->'stamp','decision','review','checks',payload->'checks',
   'note','Synthetic test of exception scope, commencement and resolution for this jurisdiction only.');
 begin perform record_regulatory(org,contributor,payload||jsonb_build_object('decision','attest','entry',doc||'{"id":"term","url":"https://law.justia.com/example"}'::jsonb));
 raise exception 'Secondary citation accepted';exception when insufficient_privilege then null;end;
 insert into provision_attestations(authority_id,region,rule_id,actor,basis,entry)
 select org,'US-GA',k,contributor,a->>'basis',doc||jsonb_build_object('id',k,'scope',payload->>'note')
 from jsonb_object_keys(a->'dossier') k;
 select x->'audit' into a from jsonb_array_elements(regulatory_register(org)) x where x->>'jurisdiction'='US-GA';
 payload:=payload||jsonb_build_object('stamp',a->'stamp');
 begin perform record_regulatory(org,first_actor,payload);raise exception 'Missing finding check';exception when insufficient_privilege then null;end;
 payload:=jsonb_set(payload,'{checks,finding}','true');
 perform record_regulatory(org,first_actor,payload);
 payload:=payload||'{"seq":1,"decision":"confirm"}';
 begin perform record_regulatory(org,second_actor,payload||'{"note":"Insufficient finding explanation."}');raise exception 'Short finding';exception when insufficient_privilege then null;end;
 perform record_regulatory(org,second_actor,payload);
 if not exists(select from regulatory_reviews where region='US-GA' and authority_id=org and decision='confirm' and evidence#>>'{finding,action}' is not null and evidence#>>'{currency,date}'='2019-07-01')
 then raise exception 'Missing finding snapshot';end if;
 insert into watch_runs(receipt) values(sha256(uuid_send(org))) returning id into n;
 insert into watch_log(run_id,jurisdiction,source_id,version,outcome) values(n,'US-IN','US-IN-ROUTE-KB',1,'changed');
 insert into watch_runs(receipt) values(sha256(uuid_send(other_org))) returning id into n;
 insert into watch_log(run_id,jurisdiction,source_id,version,outcome) values(n,'US-IN','US-IN-ROUTE-KB',1,'unchanged');
 if not regulatory_register(org) @> '[{"jurisdiction":"US-IN","audit":{"stage":"Investigate","fresh":false}}]' then raise exception 'Secondary change lost';end if;
 begin delete from regulatory_reviews;raise exception 'Mutable';exception when sqlstate 'PT409' then null;end;
end $$;
rollback;
