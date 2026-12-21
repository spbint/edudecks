begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare org uuid:=gen_random_uuid(); eid uuid:=gen_random_uuid(); code text; n int:=0; g jsonb; x record; row_data jsonb;
begin
 insert into organisations(id,name) values(org,'US notification preview');
 insert into enrolments(id,authority_id,learner_label,guardian_email,created_by,request_id,invite_digest,expires_at)
 values(eid,org,'Local','local@example.invalid',org,gen_random_uuid(),sha256(uuid_send(eid)),now()+interval '1 day');
 for code in select code_j.code from jurisdictions code_j where code_j.code in ('US-AR','US-CO','US-DE','US-GA','US-HI','US-KY','US-LA','US-MD','US-NE','US-ND','US-OH','US-WI') loop
  n:=n+1;
  insert into legislative_events(authority_id,seq,actor,operation,jurisdiction) values(org,n,org,'map',code);
  g:=family_guidance(eid,'2028-05-31');
  if g->>'profile' is distinct from code or jsonb_array_length(g->'sources')<1 or g::text like '%staff.%'
   or not (g->>'check')::boolean then raise exception 'Missing or unsafe preview %',code;end if;
  if g->'variants' is null or (g->'variants')::text like '%Acknowledge the notice%' then raise exception 'Family scope %',code;end if;
  if code='US-LA' and (g#>>'{variants,false}') like '%renewal cycle%' then raise exception 'Mixed Louisiana routes';end if;
 end loop;
 if n<>12 then raise exception 'Wrong state count';end if;
 if not exists(select from jsonb_array_elements(coverage(org)) j where j->>'jurisdiction'='US-WI' and j->>'source_id'='US-WI-HOMER-KB') then raise exception 'WI portal missing';end if;
 for x in select * from (values
 ('US-AR','late','{"facts":{"ar_late":true}}','required',null),
 ('US-AR','move','{"facts":{"us_move":true},"dates":{"us_residence":"2027-12-20"}}','upcoming','2028-01-19'),
 ('US-CO','initial','{"facts":{"continuing":false},"dates":{"us_start":"2027-01-22"}}','required','2027-01-08'),
 ('US-CO','evaluation_9','{"facts":{"grade":8}}','outside',null),
 ('US-DE','attendance','{"dates":{"us_year":"2027-01-01"}}','required','2027-07-31'),
 ('US-DE','enrolment','{"dates":{"us_year":"2027-01-01"}}','required','2027-10-05'),
 ('US-GA','renew','{"facts":{"continuing":true},"dates":{"us_year":"2027-08-01"}}','required','2027-09-01'),
 ('US-HI','annual','{}','blocked',null),
 ('US-HI','transition','{"facts":{"hi_change":true,"continuing":true}}','required',null),
 ('US-KY','annual','{"dates":{"us_term":"2027-08-20"}}','upcoming','2027-09-03'),
 ('US-LA','renew','{"facts":{"continuing":true,"la_bese":true},"dates":{"us_approval":"2026-11-30","us_year":"2027-01-01"}}','required','2027-11-30'),
 ('US-LA','renew','{"facts":{"continuing":true,"la_bese":true},"dates":{"us_approval":"2026-06-30","us_year":"2027-01-01"}}','required','2027-10-01'),
 ('US-LA','renew','{"facts":{"continuing":true,"la_bese":true},"dates":{"us_approval":"2026-06-30"}}','review',null),
 ('US-LA','renew','{"facts":{"la_bese":false}}','outside',null),
 ('US-MD','portfolio','{"facts":{"md_local":false}}','outside',null),
 ('US-MD','initial','{"facts":{"continuing":false},"dates":{"us_start":"2027-01-15"}}','review','2026-12-31'),
 ('US-NE','late','{"facts":{"ne_late":true}}','required',null),
 ('US-ND','initial','{"facts":{"continuing":false,"us_move":true}}','outside',null),
 ('US-ND','move','{"facts":{"us_move":true},"dates":{"us_residence":"2028-02-15"}}','upcoming','2028-02-29'),
 ('US-ND','test_6','{"facts":{"grade":6}}','review',null),
 ('US-OH','ack','{"dates":{"us_receipt":"2026-12-18"}}','in_window','2027-01-01'),
 ('US-OH','move','{"facts":{"us_move":true},"dates":{"us_residence":"2026-12-27"}}','in_window','2027-01-01'),
 ('US-WI','annual','{"facts":{"wi_late":false},"dates":{"us_year":"2027-08-01"}}','required','2027-10-15')
 ) t(region,id,inputs,expected,due) loop
  select r into strict row_data from jsonb_array_elements(evaluate_pack(x.region,1,'2027-01-01',x.inputs::jsonb)->'items') r where r->>'id'=x.id;
  if row_data->>'status' is distinct from x.expected or row_data->>'due' is distinct from x.due
    then raise exception 'Deadline % % %',x.region,x.id,row_data;end if;
 end loop;
 g:=harmonise(org,'{"profiles":["US-AR", "US-CO", "US-DE", "US-GA", "US-HI", "US-KY", "US-LA", "US-MD", "US-NE", "US-ND", "US-OH", "US-WI"]}');
 if g->>'enforceable' is distinct from 'false' or jsonb_array_length(g->'rows')<>76 or
 exists(select from jsonb_array_elements(g->'rows') r where r->>'topic'='unclassified') then raise exception 'Comparison';end if;
 g:=harmonise(org,'{"profiles":["US-LA"],"facts":{"continuing":true,"la_bese":true},"us_year":"2027-01-01","us_approval":"2026-11-17"}');
 if not g->'rows' @> '[{"id":"renew","due":"2027-11-17"}]' then raise exception 'Missing approval anchor';end if;
end $$;
rollback;
