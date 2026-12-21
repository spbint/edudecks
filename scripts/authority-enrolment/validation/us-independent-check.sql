begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare org uuid:=gen_random_uuid(); eid uuid:=gen_random_uuid(); code text; n int:=0; g jsonb; x record; row_data jsonb;
begin
 insert into organisations(id,name) values(org,'US independent preview');
 insert into enrolments(id,authority_id,learner_label,guardian_email,created_by,request_id,invite_digest,expires_at)
 values(eid,org,'Local','local@example.invalid',org,gen_random_uuid(),sha256(uuid_send(eid)),now()+interval '1 day');
 for code in select code_j.code from jurisdictions code_j where code_j.code in ('US-AK','US-AZ','US-ID','US-IL','US-IN','US-IA','US-MI','US-MO','US-NJ','US-OK','US-UT','US-WY') loop
  n:=n+1;
  insert into legislative_events(authority_id,seq,actor,operation,jurisdiction) values(org,n,org,'map',code);
  g:=family_guidance(eid,'2028-05-31');
  if g->>'profile' is distinct from code or jsonb_array_length(g->'sources')<1 or g::text like '%staff.%'
   or not (g->>'check')::boolean then raise exception 'Missing or unsafe preview %',code;end if;
  if g->'variants' is null or g->'variants' @? '$.*[*] ? (@.status == "blocked")' then raise exception 'Family scope %',code;end if;
  if code='US-IA' and (g#>>'{variants,3}' like '%Form A%' or g#>>'{variants,1}' like '%148 days%' or g#>'{variants,default}'<>'[]') then raise exception 'Mixed Iowa routes';end if;
  if code='US-AZ' and (g#>>'{variants,5}' like '%affidavit%' or jsonb_array_length(g#>'{variants,1}')<>3) then raise exception 'Arizona route';end if;
  if code='US-UT' and g#>'{variants,false}'<>'[]' then raise exception 'Recurring Utah submission';end if;
 end loop;
 if n<>12 then raise exception 'Wrong state count';end if;
 for x in select * from (values
 ('US-AK','parent','{"facts":{"ak_independent":false}}','outside',null),
 ('US-AK','district','{"facts":{"ak_independent":true}}','blocked',null),
 ('US-AZ','affidavit','{"facts":{"az_route":1},"dates":{"us_start":"2028-01-30"}}','upcoming','2028-02-29'),
 ('US-AZ','identity','{"facts":{"az_route":5}}','outside',null),
 ('US-AZ','renew','{"facts":{"az_route":2}}','blocked',null),
 ('US-AZ','end','{"facts":{"az_route":3},"dates":{"us_exit":"2026-12-12"}}','in_window','2027-01-11'),
 ('US-AZ','defer','{"facts":{"az_route":4}}','required',null),
 ('US-ID','register','{}','blocked',null),
 ('US-IL','notice','{}','optional',null),
 ('US-IL','time','{}','blocked',null),
 ('US-IN','registration','{}','optional',null),
 ('US-IN','high','{"facts":{"in_high":true}}','required',null),
 ('US-IN','attendance','{}','required',null),
 ('US-IA','request','{"facts":{"ia_route":1,"ia_request":false}}','outside',null),
 ('US-IA','request','{"facts":{"ia_route":1,"ia_request":true}}','required',null),
 ('US-IA','form_2','{"facts":{"ia_route":2,"ia_midyear":false},"dates":{"us_year":"2027-01-01"}}','required','2027-09-01'),
 ('US-IA','results','{"facts":{"ia_route":3}}','outside',null),
 ('US-IA','results','{"facts":{"ia_route":4}}','required',null),
 ('US-IA','form_4','{}','review',null),
 ('US-MI','nonpublic','{"facts":{"mi_nonpublic":false}}','outside',null),
 ('US-MI','report','{"facts":{"mi_nonpublic":false}}','blocked',null),
 ('US-MO','term','{"facts":{"mo_under16":false}}','outside',null),
 ('US-MO','evidence','{"facts":{"mo_under16":true}}','required',null),
 ('US-NJ','inform','{"facts":{"nj_route":1}}','optional',null),
 ('US-NJ','denied','{"facts":{"nj_route":2}}','required',null),
 ('US-NJ','transfer','{"facts":{"nj_route":3}}','required',null),
 ('US-OK','schedule','{}','optional',null),
 ('US-UT','receipt','{"dates":{"us_receipt":"2026-12-02"}}','in_window','2027-01-01'),
 ('US-UT','renew','{}','blocked',null),
 ('US-WY','submission','{"facts":{"wy_esa":false}}','blocked',null)
 ) t(region,id,inputs,expected,due) loop
  select r into strict row_data from jsonb_array_elements(evaluate_pack(x.region,1,'2027-01-01',x.inputs::jsonb)->'items') r where r->>'id'=x.id;
  if row_data->>'status' is distinct from x.expected or row_data->>'due' is distinct from x.due
    then raise exception 'Deadline % % %',x.region,x.id,row_data;end if;
 end loop;

 if valid_rule_facts('{"ia_route":5}') or valid_rule_facts('{"nj_route":4}') or valid_rule_facts('{"az_route":true}') then raise exception 'Bad route';end if;
 begin perform evaluate_pack('US-UT',1,'2027-01-01','{"local":{"renew":true}}');
 raise exception 'Prohibition bypassed';exception when insufficient_privilege then null;end;
 g:=harmonise(org,'{"profiles":["US-AK", "US-AZ", "US-ID", "US-IL", "US-IN", "US-IA", "US-MI", "US-MO", "US-NJ", "US-OK", "US-UT", "US-WY"]}');
 if g->>'enforceable' is distinct from 'false' or jsonb_array_length(g->'rows')<>84 or
 exists(select from jsonb_array_elements(g->'rows') r where r->>'topic'='unclassified') then raise exception 'Comparison';end if;
 g:=harmonise(org,'{"profiles":["US-IA","US-MO","US-NJ"],"facts":{"ia_route":3,"mo_under16":false,"nj_route":1}}');
 if g->'rows' @> '[{"id":"results"}]' or g->'rows' @> '[{"id":"term"}]' or not g->'rows' @> '[{"id":"inform","status":"optional"}]' then raise exception 'Mixed routes';end if;
end $$;
rollback;
