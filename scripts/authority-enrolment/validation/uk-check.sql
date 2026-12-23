begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare org uuid:=gen_random_uuid(); eid uuid:=gen_random_uuid(); code text; n int:=0; g jsonb; x record; row_data jsonb;
begin
 insert into organisations(id,name) values(org,'UK preview');
 insert into enrolments(id,authority_id,learner_label,guardian_email,created_by,request_id,invite_digest,expires_at)
 values(eid,org,'Local','local@example.invalid',org,gen_random_uuid(),sha256(uuid_send(eid)),now()+interval '1 day');
 for code in select code_j.code from jurisdictions code_j where country='GB' loop
  n:=n+1;
  insert into legislative_events(authority_id,seq,actor,operation,jurisdiction) values(org,n,org,'map',code);
  g:=family_guidance(eid,'2028-05-31');
  if g->>'profile' is distinct from code or jsonb_array_length(g->'sources')<1 or g::text like '%staff.%'
   or not (g->>'check')::boolean then raise exception 'Missing or unsafe preview %',code;end if;
  if g->>'question' is null or not (g->'variants' ?& array['default','true','false'])
    or (g->'variants')::text ~ 'SA1|ten school days|six weeks' then raise exception 'Family separation %',code;end if;
 end loop;
 if (select count(*) from legal_sources where jurisdiction='GB-SCT' and status='reference' and url like '%/home-education-guidance-2/pages/%')<>2 then raise exception 'Scottish source edition';end if;
 if n<>4 or has_table_privilege('authenticated','preview_packs','select') then raise exception 'UK access';end if;
 if jsonb_array_length(evaluate_pack('GB-ENG',1,'2026-12-20','{}')->'items')<>4 then raise exception 'Historical England';end if;
 for x in select * from (values
 ('GB-ENG','order','{"attendance_order":true}','required'),
 ('GB-ENG','mainstream','{"special_school":false}','blocked'),
 ('GB-SCT','consent','{}','review'),
 ('GB-SCT','consent','{"sc_withdrawal":true}','required'),
 ('GB-SCT','consent','{"sc_withdrawal":false}','outside'),
 ('GB-SCT','notify','{"sc_withdrawal":false}','optional'),
 ('GB-SCT','decision','{"sc_withdrawal":true}','disabled'),
 ('GB-WLS','consent','{"welsh_roll":true}','review'),
 ('GB-WLS','consent','{"welsh_roll":true,"welsh_placement":true}','required'),
 ('GB-WLS','school_return','{"welsh_roll":true}','required'),
 ('GB-WLS','aln','{"welsh_aln":true}','required'),
 ('GB-NIR','sa1','{"ni_on_roll":false}','outside'),
 ('GB-NIR','support','{}','optional'),
 ('GB-NIR','statement','{"ni_statement":true}','required')
 ) t(region,id,facts,expected) loop
  select r into strict row_data from jsonb_array_elements(evaluate_pack(x.region,1,'2026-12-22',
   jsonb_build_object('facts',x.facts::jsonb))->'items') r where r->>'id'=x.id;
  if row_data->>'status' is distinct from x.expected or row_data->>'due' is not null
    then raise exception 'UK status %',x.id;end if;
 end loop;
 g:=harmonise(org,'{"profiles":["GB-ENG","GB-SCT","GB-WLS","GB-NIR"]}');
 if g->>'enforceable' is distinct from 'false' or jsonb_array_length(g->'rows')<>27
 or exists(select from jsonb_array_elements(g->'rows') r where r->>'topic'='unclassified' or r->>'profile' not like 'GB-%')
 then raise exception 'UK comparison %',jsonb_array_length(g->'rows');end if;
end $$;
rollback;
