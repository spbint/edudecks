begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare org uuid:=gen_random_uuid(); eid uuid:=gen_random_uuid(); code text; n int:=0; g jsonb; x record; row_data jsonb;
begin
 insert into organisations(id,name) values(org,'US completion preview');
 insert into enrolments(id,authority_id,learner_label,guardian_email,created_by,request_id,invite_digest,expires_at)
 values(eid,org,'Local','local@example.invalid',org,gen_random_uuid(),sha256(uuid_send(eid)),now()+interval '1 day');
 for code in select code_j.code from jurisdictions code_j where code_j.code in ('US-AL','US-CA','US-CT','US-KS','US-MS','US-MT','US-NV','US-NM','US-SD','US-TN','US-VT','US-DC') loop
  n:=n+1;
  insert into legislative_events(authority_id,seq,actor,operation,jurisdiction) values(org,n,org,'map',code);
  g:=family_guidance(eid,'2028-05-31');
  if g->>'profile' is distinct from code or jsonb_array_length(g->'sources')<1 or g::text like '%staff.%'
   or not (g->>'check')::boolean then raise exception 'Missing or unsafe preview %',code;end if;
  if g->'variants' is null or g->'variants' @? '$.*[*] ? (@.status == "blocked")' then raise exception 'Family scope %',code;end if;
  if code='US-TN' and (g#>>'{variants,2}' like '%180 days%' or g#>>'{variants,1-6}' like '%testing%' or g#>>'{variants,1-7}' not like '%grade 7 testing%' or g#>'{variants,default}'<>'[]') then raise exception 'Tennessee grade or route';end if;
  if code='US-CA' and (g#>>'{variants,4}' like '%Affidavit%' or g#>'{variants,default}'<>'[]') then raise exception 'California scope';end if;
  if code='US-VT' and g#>>'{variants,3}' like '%175 days%' then raise exception 'Vermont withdrawal';end if;
 end loop;
 if n<>12 then raise exception 'Wrong state count';end if;
 for x in select * from (values
 ('US-AL','term','{"facts":{"al_route":2}}','outside',null),
 ('US-CA','annual','{"facts":{"ca_route":1},"dates":{"us_year":"2027-01-01"}}','required','2027-10-15'),
 ('US-CT','withdraw','{"facts":{"ct_withdraw":true}}','outside',null),
 ('US-KS','annual','{"facts":{"ks_new":false}}','blocked',null),
 ('US-MS','annual','{"facts":{"ms_late":false},"dates":{"us_year":"2027-01-01"}}','required','2027-08-15'),
 ('US-MT','inspection','{"facts":{"mt_request":false}}','outside',null),
 ('US-NV','notice_2','{"facts":{"nv_route":2},"dates":{"us_exit":"2027-12-24"}}','upcoming','2028-01-03'),
 ('US-NV','notice_3','{"facts":{"nv_route":3},"dates":{"us_residence":"2028-01-30"}}','upcoming','2028-02-29'),
 ('US-NV','notice_4','{"facts":{"nv_route":4},"dates":{"change_date":"2027-01-01"}}','in_window','2027-01-31'),
 ('US-NM','annual','{"facts":{"nm_first":false},"dates":{"us_year":"2027-11-01"}}','required','2027-08-01'),
 ('US-SD','renew','{"facts":{"sd_route":2}}','blocked',null),
 ('US-TN','test_5','{"facts":{"tn_route":2,"grade":5}}','outside',null),
 ('US-VT','upload','{}','blocked',null),
 ('US-DC','annual','{"facts":{"dc_route":2},"dates":{"us_year":"2027-11-01"}}','required','2027-08-15')
 ) t(region,id,inputs,expected,due) loop
  select r into strict row_data from jsonb_array_elements(evaluate_pack(x.region,1,'2027-01-01',x.inputs::jsonb)->'items') r where r->>'id'=x.id;
  if row_data->>'status' is distinct from x.expected or row_data->>'due' is distinct from x.due
    then raise exception 'Deadline % % %',x.region,x.id,row_data;end if;
 end loop;


 if valid_rule_facts('{"tn_route":4}') or valid_rule_facts('{"nv_route":6}') or valid_rule_facts('{"al_route":true}') then raise exception 'Bad route';end if;
 for x in select * from (values
 ('2027-06-30','withdraw','outside'),('2027-07-01','withdraw','required'),
 ('2028-06-30','intent','outside'),('2028-07-01','intent','required')) t(d,id,expected) loop
 select r into strict row_data from jsonb_array_elements(evaluate_pack('US-CT',1,x.d::date,'{"facts":{"ct_withdraw":true,"ct_covered":true},"dates":{"us_year":"2028-01-01"}}')->'items') r where r->>'id'=x.id;
 if row_data->>'status' is distinct from x.expected then raise exception 'Phase % %',x.d,row_data;end if;
 end loop;
 g:=harmonise(org,'{"profiles":["US-AL", "US-CA", "US-CT", "US-KS", "US-MS", "US-MT", "US-NV", "US-NM", "US-SD", "US-TN", "US-VT", "US-DC"]}');
 if g->>'enforceable' is distinct from 'false' or jsonb_array_length(g->'rows')<>(case when (now() at time zone 'America/New_York')::date<date '2027-07-01' then 94 when (now() at time zone 'America/New_York')::date<date '2028-07-01' then 95 else 96 end) or
 exists(select from jsonb_array_elements(g->'rows') r where r->>'topic'='unclassified') then raise exception 'Comparison %',jsonb_array_length(g->'rows');end if;
end $$;
rollback;
