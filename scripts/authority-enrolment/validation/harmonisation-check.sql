begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); data jsonb; r jsonb; scenario jsonb; settings jsonb;
begin
 insert into organisations(id,name) values(a,'Baseline A'),(b,'Baseline B');
 data:=harmonise(a,'{}');
 if jsonb_array_length(data->'regions')<>63 or jsonb_array_length(data->'profiles')<>63 or data->>'local' is not null
 or data->'benchmarks'<>'[]' or data->>'enforceable'<>'false'
 or exists(select from jsonb_array_elements(data->'rows') x where x->>'topic'='unclassified')
 then raise exception 'Unmapped or unknown profile';end if;
 scenario:='{"fullYear":true,"facts":{"grade":7,"qld_route":4,"continuing":true,"selected":true,"approved_exemption":false},"expiry":"2027-06-30"}';
 data:=harmonise(a,scenario);
 if not data->'benchmarks' @> '[{"topic":"reports","maximum":4,"contributors":{"AU-QLD":1,"US-NY":4}},{"topic":"hours","maximum":990}]'
 or not data->'alerts' @> '[{"topic":"entry","destination":"US-TX"},{"topic":"curriculum","destination":"GB-ENG"},{"topic":"planning","kind":"family choice"}]'
 or not data->'rows' @> '[{"id":"renewal","opens":"2027-03-17","due":"2027-04-07"}]'
 then raise exception 'Crosswalk or conflicts % %',data->'benchmarks',data->'alerts';end if;
 data:=harmonise(a,'{"fullYear":true,"facts":{"grade":6,"selected":true,"approved_exemption":true}}');
 if not data->'benchmarks' @> '[{"topic":"hours","maximum":900}]' or data->'alerts' @> '[{"topic":"curriculum","origin":"AU-VIC"}]'
 or data->'rows' @> '[{"id":"area"}]' then raise exception 'Grade or exemption';end if;
 if harmonise(a,'{"profiles":["US-DC"]}')->'rows'='[]' or
 harmonise(a,'{"profiles":["AU-QLD"],"facts":{"qld_route":4},"fullYear":true}')#>>'{benchmarks,0,maximum}' is distinct from '1'
 then raise exception 'Comparison isolation';end if;
 foreach r in array array['{"profiles":["EXAMPLE"]}'::jsonb,'{"facts":{"grade":13}}','{"local":{"access":false}}','{"fullYear":"true"}'] loop
  begin perform harmonise(a,r);raise exception 'Invalid input';exception when invalid_parameter_value then null;end;
 end loop;
 insert into legislative_events(authority_id,seq,actor,operation,jurisdiction) values(a,1,a,'map','AU-VIC');
 settings:=config_baseline(a,'AU-VIC',1)->'settings'||'{"staff.skip_benchmark":true,"review_meeting":true}'::jsonb;
 insert into config_events(authority_id,seq,mapping,profile,revision,actor,operation,reason,details)
 values(a,1,1,'AU-VIC',1,a,'propose','Local display',jsonb_build_object('settings',settings));
 if harmonise(a,scenario)->'benchmarks'='[]' then raise exception 'Early opt out';end if;
 insert into config_events(authority_id,seq,mapping,profile,revision,actor,operation,reason,details,proposal)
 values(a,2,1,'AU-VIC',1,b,'approve','Local approval',jsonb_build_object('settings',settings),1);
 data:=harmonise(a,scenario);
 if data->'benchmarks'<>'[]' or not data->'rows' @> '[{"id":"review_meeting","status":"local"},{"id":"access","status":"safeguard"}]'
 or harmonise(b,scenario)->'benchmarks'='[]' then raise exception 'Approved option scope';end if;
 insert into enrolments(id,authority_id,learner_label,guardian_email,created_by,request_id,invite_digest,expires_at)
 values(a,b,'Local','local@example.invalid',b,gen_random_uuid(),sha256(uuid_send(a)),now()+interval '1 day');
 insert into legislative_events(authority_id,seq,actor,operation,jurisdiction) values(b,1,b,'map','AU-QLD');
 data:=family_guidance(a,null);
 if not data#>'{variants,4}' @> '[{"reuse":"Next program planning"}]' or
 data#>'{variants,default}' @> '[{"reuse":"Next program planning"}]' then raise exception 'Conditional reuse';end if;
 insert into legislative_events(authority_id,seq,actor,operation,jurisdiction) values(b,2,b,'map','US-NY');
 if (select count(*) from jsonb_array_elements(family_guidance(a,null)#>'{variants,7}') x
  where x->>'reuse' is not null)<>3 then raise exception 'Unsafe reuse scope';end if;
 if has_function_privilege('anon','public.authority_harmonisation(uuid,jsonb)','execute')
 or has_function_privilege('authenticated','harmonise(uuid,jsonb)','execute') then raise exception 'Grants';end if;
 begin perform public.authority_harmonisation(a,'{}');raise exception 'Unsigned';exception when insufficient_privilege then null;end;
end $$;
rollback;
