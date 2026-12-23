begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare org uuid:=gen_random_uuid(); eid uuid:=gen_random_uuid(); code text; n int:=0; g jsonb; x record; row_data jsonb;
begin
 insert into organisations(id,name) values(org,'Australia preview');
 insert into enrolments(id,authority_id,learner_label,guardian_email,created_by,request_id,invite_digest,expires_at)
 values(eid,org,'Local','local@example.invalid',org,gen_random_uuid(),sha256(uuid_send(eid)),now()+interval '1 day');
 for code in select code_j.code from jurisdictions code_j where country='AU' loop
  n:=n+1;
  insert into legislative_events(authority_id,seq,actor,operation,jurisdiction) values(org,n,org,'map',code);
  g:=family_guidance(eid,'2028-05-31');
  if g->>'profile' is distinct from code or jsonb_array_length(g->'sources')<1 or g::text like '%staff.%'
   or not (g->>'check')::boolean then raise exception 'Missing or unsafe preview %',code;end if;
  if code='AU-ACT' and not g#>'{variants,true}' @> '[{"due":"2028-02-29"}]' then raise exception 'ACT leap renewal';end if;
  if code='AU-NSW' and (g->>'question'<>'nsw_prior' or
   jsonb_array_length(g#>'{variants,true}')<>jsonb_array_length(g#>'{variants,false}')+1) then raise exception 'NSW renewal';end if;
 end loop;
 if n<>8 then raise exception 'Incomplete Australia';end if;
 for x in select * from (values
 ('AU-ACT','intent','{"dates":{"registration":"2026-11-30"}}','in_window','2027-02-28'),
 ('AU-ACT','renewal','{"facts":{"continuing":true},"dates":{"expiry":"2027-03-31"}}','review','2026-12-31'),
 ('AU-WA','new_year','{"facts":{"wa_new_year":true},"dates":{"school_year":"2027-01-01"}}','required','2027-02-26'),
 ('AU-WA','leaving','{"facts":{"wa_leaver":true},"dates":{"departure":"2026-12-18"}}','in_window','2027-01-01'),
 ('AU-WA','leaving','{"facts":{"wa_leaver":true,"wa_new_year":true},"dates":{"departure":"2026-12-18"}}','review',null),
 ('AU-NSW','lead','{}','optional',null),
 ('AU-NSW','renewal','{"facts":{"nsw_prior":false}}','outside',null),
 ('AU-SA','social','{}','required',null),
 ('AU-NT','response','{"facts":{"nt_request":true},"dates":{"request":"2026-12-19"}}','in_window','2027-01-02'),
 ('AU-NT','notice','{"facts":{"nt_change":true},"dates":{"change_date":"2026-12-17"}}','review','2026-12-31'),
 ('AU-NT','senior','{"facts":{"nt_senior":false}}','outside',null)
 ) t(region,id,inputs,status,due) loop
  select v into row_data from jsonb_array_elements(evaluate_pack(x.region,1,'2027-01-01',x.inputs::jsonb)->'items') v where v->>'id'=x.id;
  if row_data->>'status' is distinct from x.status or row_data->>'due' is distinct from x.due
   then raise exception 'Unexpected % % %',x.region,x.id,row_data;end if;
 end loop;
 g:=harmonise(org,'{"profiles":["AU-NT","AU-ACT"],"fullYear":true,"facts":{"nt_senior":true}}');
 if jsonb_array_length(g->'benchmarks')<>1 or g#>>'{benchmarks,0,topic}'<>'reports' then raise exception 'Mixed weekly and annual units';end if;
end $$;
rollback;
