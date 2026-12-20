-- Disposable cluster, unclaimed enrolments, no accounts or sign-ins.
begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare org uuid:=gen_random_uuid(); rec uuid:=gen_random_uuid(); other uuid:=gen_random_uuid();
 d date:='2027-01-01'; period jsonb; areas text[]:=pathway_areas(); slot text; result jsonb;
begin
 insert into organisations(id,name) values(org,'Local pathways check');
 insert into legislative_events(authority_id,seq,actor,operation,jurisdiction) values(org,1,gen_random_uuid(),'map','AU-VIC');
 insert into enrolments(id,authority_id,learner_label,guardian_email,created_by,request_id,invite_digest,expires_at)
 select k,org,'Local','local@example.invalid',gen_random_uuid(),gen_random_uuid(),sha256(uuid_send(k)),now()+interval '1 day'
 from unnest(array[rec,other]) k;
 period:=pathway_period(jsonb_build_object('review',d+10,'until',d+20),d);
 if pathway_status('approve',period,d+10)<>'review_due' or pathway_status('approve',period,d+21)<>'expired'
 or pathway_status('renew',pathway_period(jsonb_build_object('review',d+1,'ongoing',true),d),d+50)<>'review_due'
 or pathway_actions('pending','officer',false,true)<>'{}' or pathway_actions('appealed','registrar',false,false)<>'{}'
 or pathway_actions('pending','officer',true,true)<>array['approve','decline']
 or pathway_actions('appealed','registrar',false,true)<>array['uphold','overturn']
 then raise exception 'Review or scope failure';end if;
 for i in 1..7 loop
  slot:=pathway_slot('AU-VIC','area',areas[i],null);
  perform check_pathway_slot(rec,1,1,d,slot,null);
  insert into pathway_events(enrolment_id,seq,request_no,authority_id,mapping,profile,revision,assignment,actor,capacity,action,reason,details)
   values(rec,i*2-1,i*2-1,org,1,'AU-VIC',1,1,gen_random_uuid(),'guardian','request','Local request',
     jsonb_build_object('slot',slot,'kind','area','area',areas[i])),
    (rec,i*2,i*2-1,org,1,'AU-VIC',1,1,gen_random_uuid(),'registrar','approve','Local decision',period);
 end loop;
 result:=pathway_projection(rec,1,'AU-VIC',1,d+20);
 if (select count(*) from jsonb_array_elements(result->'coverage') x where x->>'status'='outside')<>7
 or (select count(*) from jsonb_array_elements(result->'coverage') x where x->>'status'='required')<>1
 or pathway_projection(other,1,'AU-VIC',1,d)->'arrangements'<>'[]'::jsonb
 or pathway_projection(rec,2,'AU-VIC',1,d)->'arrangements'<>'[]'::jsonb
 or pathway_projection(rec,1,'AU-VIC',1,d+21)->'arrangements'<>'[]'::jsonb
 or jsonb_array_length(pathway_queue(rec,1,1,d,'guardian',gen_random_uuid()))<>7
 then raise exception 'Projection leaked or wrong %',result;end if;
 begin
  perform check_pathway_slot(rec,1,1,d,'area:'||areas[8],null);
  raise exception 'Final exemption allowed';
 exception when sqlstate 'PT409' then null;end;
 perform check_pathway_slot(rec,1,1,d,pathway_slot('AU-VIC','alternative',null,'oral'),null);
 begin
  perform pathway_slot('GB-ENG','area',areas[1],null);
  raise exception 'Unsupported exemption allowed';
 exception when invalid_parameter_value then null;end;
 begin
  update pathway_events set reason='Rewritten history';
  raise exception 'Ledger mutable';
 exception when sqlstate 'PT409' then null;end;
 if has_function_privilege('anon','public.authority_pathways(uuid,uuid,text,jsonb)','EXECUTE')
 or has_table_privilege('authenticated','pathway_documents','SELECT') then raise exception 'Direct access';end if;
end $$;
rollback;
