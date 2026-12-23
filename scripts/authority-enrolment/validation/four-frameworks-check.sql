-- Exercise the public-source previews without creating accounts or activating obligations.
begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare t record; r jsonb; result jsonb; org uuid:=gen_random_uuid(); eid uuid:=gen_random_uuid(); code text; n int:=0;
begin
 insert into organisations(id,name) values(org,'Four preview checks');
 insert into enrolments(id,authority_id,learner_label,guardian_email,created_by,request_id,invite_digest,expires_at)
 values(eid,org,'Local','local@example.invalid',org,gen_random_uuid(),sha256(uuid_send(eid)),now()+interval '1 day');
 foreach code in array array['AU-TAS','AU-QLD','AU-VIC','US-TX'] loop
  n:=n+1;
  insert into legislative_events(authority_id,seq,actor,operation,jurisdiction) values(org,n,org,'map',code);
  result:=family_guidance(eid,'2027-06-30');
  if result->>'profile' is distinct from code or result->'variants' @? '$.*[*] ? (@.status == "blocked")' or
    result#>>'{projection,enforceable}' is distinct from 'false' then raise exception 'Invalid guidance %',code;end if;
  if code='AU-QLD' and (result#>>'{variants,3}' like '%annual educational progress%' or
   result#>>'{variants,3}' not like '%60-day%' or result#>>'{variants,1}' like '%Annual progress%' or
   result#>>'{variants,4}' not like '%Next program planning%' or result#>>'{variants,5}' like '%Next program planning%')
   then raise exception 'Queensland reporting isolation';end if;
  if code='AU-VIC' and (jsonb_array_length(result#>'{projection,coverage}')<>8 or result#>>'{variants,3}' like '%Attach a learning plan%') then raise exception 'Victorian pathways';end if;
  if code='US-TX' and (result#>>'{variants,4}' like '%good citizenship%' or result#>>'{variants,2}' not like '%in writing%' or result#>>'{variants,1}' like '%district’s written request%') then raise exception 'Texas guidance';end if;
 end loop;
 for t in select * from (values
 ('AU-TAS','hep_future','{"facts":{"tas_teen":false}}','outside',null,null),
 ('AU-TAS','hep_future','{"facts":{"tas_teen":true}}','required',null,null),
 ('AU-TAS','summary_return','{"facts":{"continuing":false,"tas_prior":true}}','required',null,null),
 ('AU-TAS','summary_return','{"facts":{"continuing":true,"tas_prior":true}}','outside',null,null),
 ('AU-TAS','transition','{"facts":{"tas_y10":true},"dates":{"tas_year":"2027-04-30"}}','required',null,'2027-12-24'),
 ('AU-TAS','entry_consent','{}','blocked',null,null),
 ('AU-QLD','progress','{"facts":{"qld_route":3}}','outside',null,null),
 ('AU-QLD','progress','{"facts":{"qld_route":4},"dates":{"qld_anniversary":"2028-05-31"}}','upcoming','2028-02-29','2028-03-31'),
 ('AU-QLD','no_plan','{"facts":{"qld_route":3}}','blocked',null,null),
 ('AU-QLD','end','{"facts":{"qld_route":3},"dates":{"qld_notice":"2028-01-01"}}','upcoming','2028-01-01','2028-03-01'),
 ('AU-QLD','decision','{"facts":{"qld_route":2},"dates":{"qld_decision":"2027-01-01"}}','in_window','2027-01-01','2027-04-01'),
 ('AU-QLD','address','{"facts":{"qld_move":true},"dates":{"qld_address":"2027-12-20"}}','upcoming','2027-12-20','2028-01-17'),
 ('AU-VIC','year_start','{"facts":{"vic_route":1,"vic_start":true},"dates":{"vic_year":"2027-01-01"}}','required',null,'2027-11-30'),
 ('AU-VIC','annual','{"facts":{"vic_route":2},"dates":{"vic_year":"2027-01-01"}}','required',null,'2027-11-29'),
 ('AU-VIC','area','{"facts":{"vic_route":1,"selected":true,"approved_exemption":false}}','outside',null,null),
 ('AU-VIC','area','{"facts":{"vic_route":2,"selected":true,"approved_exemption":true}}','outside',null,null),
 ('AU-VIC','stop','{"facts":{"vic_route":3},"dates":{"vic_stop":"2027-12-28"}}','required',null,'2028-01-11'),
 ('US-TX','annual','{"facts":{"tx_route":3}}','blocked',null,null),
 ('US-TX','assurance','{"facts":{"tx_route":2}}','outside',null,null),
 ('US-TX','citizenship','{"facts":{"tx_route":1}}','required',null,null),
 ('US-TX','inspection','{"facts":{"tx_route":2}}','blocked',null,null)
 ) cases(region,id,inputs,expected,opens,due) loop
  select x into strict r from jsonb_array_elements(evaluate_pack(t.region,1,'2027-01-01',t.inputs::jsonb)->'items') x where x->>'id'=t.id;
  if r->>'status' is distinct from t.expected or r->>'opens' is distinct from t.opens or r->>'due' is distinct from t.due then raise exception 'Incorrect % % %',t.region,t.id,r;end if;
 end loop;
 if valid_rule_facts('{"qld_route":7}') or valid_rule_facts('{"vic_route":4}') or valid_rule_facts('{"tx_route":true}') then raise exception 'Bad route accepted';end if;
 result:=harmonise(org,'{"profiles":["AU-TAS","AU-VIC","AU-QLD","US-TX"],"facts":{"qld_route":3,"continuing":true,"vic_route":2,"tx_route":4,"tas_teen":false},"fullYear":true}');
 if result->>'enforceable'<>'false' or result->'benchmarks'<>'[]' or result->'rows' @> '[{"id":"hep_future"}]' or result->'rows' @> '[{"id":"progress"}]' then raise exception 'Cross-profile leakage';end if;
 if exists(select from jsonb_array_elements(regulatory_register(org)) j where j->>'jurisdiction' in ('AU-TAS','AU-QLD','AU-VIC','US-TX')
   and (j#>'{audit,holds}' ? 'Incomplete rule coverage' or j#>>'{audit,stage}'='Peer reviewed')) then raise exception 'Unexpected assurance result';end if;
end $$;
rollback;
