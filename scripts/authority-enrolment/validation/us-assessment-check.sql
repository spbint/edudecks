begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare org uuid:=gen_random_uuid(); eid uuid:=gen_random_uuid(); code text; n int:=0; g jsonb; x record; row_data jsonb;
begin
 insert into organisations(id,name) values(org,'US assessment preview');
 insert into enrolments(id,authority_id,learner_label,guardian_email,created_by,request_id,invite_digest,expires_at)
 values(eid,org,'Local','local@example.invalid',org,gen_random_uuid(),sha256(uuid_send(eid)),now()+interval '1 day');
 for code in select code_j.code from jurisdictions code_j where code_j.code in ('US-FL','US-NC','US-SC','US-VA','US-WA','US-OR','US-MN','US-ME','US-NH','US-WV') loop
  n:=n+1;
  insert into legislative_events(authority_id,seq,actor,operation,jurisdiction) values(org,n,org,'map',code);
  g:=family_guidance(eid,'2028-05-31');
  if g->>'profile' is distinct from code or jsonb_array_length(g->'sources')<1 or g::text like '%staff.%'
   or not (g->>'check')::boolean then raise exception 'Missing or unsafe preview %',code;end if;
  if code='US-WV' and (coalesce(g#>>'{variants,true-11}','') not like '%grade 11 results%' or g#>>'{variants,true-4}' like '%results by%' or g#>>'{variants,false}' like '%Assess annually%') then raise exception 'WV route';end if;
  if code='US-SC' and (g#>>'{variants,3}' like '%district testing%' or coalesce(g#>>'{variants,1}','') not like '%district testing%') then raise exception 'SC options';end if;
  if code='US-NH' and (g->'variants' @> '{"false":[{"status":"required"}]}' or not g->'variants' @> '{"true":[{"status":"required"}]}') then raise exception 'NH declaration';end if;
 end loop;
 if n<>10 then raise exception 'Missing profiles';end if;
 if exists(select from framework_sources where jurisdiction='US-NH' and source_id='US-NH-KB' and version=1) then raise exception 'NH stale guidance';end if;
 for x in select * from (values
 ('US-SC','district_report','{"sc_route":3}','outside'),
 ('US-SC','scaihs','{"sc_route":2}','required'),
 ('US-SC','district_test','{}','review'),
 ('US-NH','evaluation','{}','blocked'),
 ('US-NH','declare','{"nh_trigger":false}','outside'),
 ('US-ME','continue','{"continuing":false}','outside'),
 ('US-ME','continue','{"continuing":true}','required'),
 ('US-OR','test_8','{"grade":8,"or_standard":false}','outside'),
 ('US-OR','test_10','{"grade":10,"or_standard":true}','required'),
 ('US-OR','scores','{"or_request":false}','outside'),
 ('US-FL','termination','{"fl_end":true}','required'),
 ('US-FL','upload','{}','blocked'),
 ('US-VA','progress','{"va_scope":false}','outside'),
 ('US-VA','progress','{}','review'),
 ('US-WA','transfer','{"wa_transfer":true}','required'),
 ('US-MN','extra','{"mn_low":true,"mn_scope":false}','outside'),
 ('US-NC','request','{"nc_request":false}','outside'),
 ('US-WV','result_5','{"grade":5,"wv_notice":true}','required'),
 ('US-WV','result_5','{"grade":5,"wv_notice":false}','outside')
 ) t(region,id,facts,expected) loop
  select r into strict row_data from jsonb_array_elements(evaluate_pack(x.region,1,'2026-12-22',
   jsonb_build_object('facts',x.facts::jsonb))->'items') r where r->>'id'=x.id;
  if row_data->>'status' is distinct from x.expected or row_data->>'due' is not null
    then raise exception 'US status %',x.id;end if;
 end loop;

 if valid_rule_facts('{"sc_route":4}') or valid_rule_facts('{"sc_route":true}') then raise exception 'Bad route';end if;
 g:=harmonise(org,'{"profiles":["US-FL", "US-NC", "US-SC", "US-VA", "US-WA", "US-OR", "US-MN", "US-ME", "US-NH", "US-WV"]}');
 if g->>'enforceable' is distinct from 'false' or jsonb_array_length(g->'rows')<>67 or
 exists(select from jsonb_array_elements(g->'rows') r where r->>'topic'='unclassified') then raise exception 'Comparison';end if;
 g:=harmonise(org,'{"profiles":["US-SC"],"facts":{"sc_route":3}}');
 if g->'rows' @> '[{"id":"district_test"}]' or not g->'rows' @> '[{"id":"association_report","handling":"private"}]' then raise exception 'SC isolation';end if;
end $$;
rollback;
