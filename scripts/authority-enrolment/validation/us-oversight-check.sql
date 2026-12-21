begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare org uuid:=gen_random_uuid(); eid uuid:=gen_random_uuid(); code text; n int:=0; g jsonb; x record; row_data jsonb;
begin
 insert into organisations(id,name) values(org,'US oversight preview');
 insert into enrolments(id,authority_id,learner_label,guardian_email,created_by,request_id,invite_digest,expires_at)
 values(eid,org,'Local','local@example.invalid',org,gen_random_uuid(),sha256(uuid_send(eid)),now()+interval '1 day');
 for code in select code_j.code from jurisdictions code_j where code_j.code in ('US-MA','US-PA','US-NY','US-RI') loop
  n:=n+1;
  insert into legislative_events(authority_id,seq,actor,operation,jurisdiction) values(org,n,org,'map',code);
  g:=family_guidance(eid,'2028-05-31');
  if g->>'profile' is distinct from code or jsonb_array_length(g->'sources')<1 or g::text like '%staff.%'
   or not (g->>'check')::boolean then raise exception 'Missing or unsafe preview %',code;end if;
  if g->'variants' is null or (g->'variants')::text ~ 'district business calendar|Require a home visit|general district approval'
    then raise exception 'Staff rule exposed %',code;end if;
  if code='US-PA' and coalesce(g#>>'{variants,3}','') not like '%grade 3 test%' then raise exception 'Grade 3 missing';end if;
  if code='US-RI' and (g#>>'{variants,false}') like '%Keep home test%' then raise exception 'Test not selected';end if;
 end loop;
 if n<>4 or jsonb_array_length(evaluate_pack('US-NY',1,'2026-12-20','{}')->'items')<>17
 then raise exception 'Historical pack changed or missing state';end if;
 for x in select * from (values
 ('US-MA','approval','{}','required'),
 ('US-MA','visit','{}','blocked'),
 ('US-MA','evaluation','{"ma_evaluation":true}','required'),
 ('US-RI','online','{}','review'),
 ('US-RI','tests','{"ri_home_test":false}','outside'),
 ('US-RI','tests','{"ri_home_test":true}','required'),
 ('US-PA','approval','{}','blocked'),
 ('US-PA','idea','{"pa_idea":false}','outside'),
 ('US-PA','idea','{"pa_idea":true}','required'),
 ('US-PA','test_3','{}','review'),
 ('US-PA','test_5','{"grade":5}','required'),
 ('US-PA','test_8','{"grade":7}','outside'),
 ('US-PA','test_8','{"grade":8}','required'),
 ('US-NY','revision','{"ny_deficiency":true}','required'),
 ('US-NY','remediation','{}','review'),
 ('US-NY','remediation','{"ny_probation":false}','outside')
 ) t(region,id,facts,expected) loop
  select r into strict row_data from jsonb_array_elements(evaluate_pack(x.region,1,'2026-12-22',
   jsonb_build_object('facts',x.facts::jsonb))->'items') r where r->>'id'=x.id;
  if row_data->>'status' is distinct from x.expected or row_data->>'due' is not null
    then raise exception 'US status %',x.id;end if;
 end loop;
 g:=harmonise(org,'{"profiles":["US-MA","US-RI","US-PA","US-NY"]}');
 if g->>'enforceable' is distinct from 'false' or jsonb_array_length(g->'rows')<>53
 or exists(select from jsonb_array_elements(g->'rows') r where r->>'topic'='unclassified' or r->>'profile' not in ('US-MA','US-RI','US-PA','US-NY'))
 then raise exception 'US comparison %',jsonb_array_length(g->'rows');end if;
 g:=harmonise(org,'{"profiles":["US-PA","US-RI"],"fullYear":true,"facts":{"grade":4}}');
 if g->'benchmarks'<>'[]' or exists(select from jsonb_array_elements(g->'rows') r where r->>'profile'='US-PA' and r->>'module'='testing')
 then raise exception 'Alternative time routes or grade leaked';end if;
 begin perform evaluate_pack('US-MA',1,'2026-12-22','{"local":{"visit":true}}');
 raise exception 'Prohibition bypassed';exception when insufficient_privilege then null;end;
end $$;
rollback;
