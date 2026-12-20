begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare org uuid:=gen_random_uuid(); eid uuid:=gen_random_uuid(); r text; n int:=0; g jsonb;
begin
 insert into organisations(id,name) values(org,'Family check');
 insert into enrolments(id,authority_id,learner_label,guardian_email,created_by,request_id,invite_digest,expires_at)
 values(eid,org,'Local','family@example.invalid',gen_random_uuid(),gen_random_uuid(),sha256(uuid_send(eid)),now()+interval '1 day');
 if family_guidance(eid,null) is not null then raise exception 'Unmapped guidance';end if;
 foreach r in array array['AU-TAS','AU-VIC','AU-QLD','GB-ENG','US-NY','US-TX'] loop
  n:=n+1;
  insert into legislative_events(authority_id,seq,actor,operation,jurisdiction) values(org,n,gen_random_uuid(),'map',r);
  g:=family_guidance(eid,'2027-06-30');
  if g->>'profile' is distinct from r or g::text like '%staff.%' or g->'projection'->>'enforceable'<>'false'
   or (r<>'AU-VIC' and jsonb_array_length(g#>'{variants,default}')=0)
   or (r='AU-VIC' and (jsonb_array_length(g#>'{projection,coverage}')<>8 or g#>>'{options,0,enabled}' is distinct from 'false'))
   or (r='AU-TAS' and (g#>>'{variants,true,0,due}' is distinct from '2027-04-07' or g#>>'{variants,default,0,due}' is not null))
   or (r='US-NY' and jsonb_array_length(g#>'{variants,3}')<>jsonb_array_length(g#>'{variants,default}')+1)
   then raise exception 'Incorrect profile % %',r,g;end if;
 end loop;
 if has_function_privilege('anon','public.authority_family_dashboard()','EXECUTE')
 or has_function_privilege('authenticated','family_guidance(uuid,date)','EXECUTE') then raise exception 'Dashboard grants';end if;
 begin
  perform public.authority_family_dashboard();
  raise exception 'Unsigned read';
 exception when insufficient_privilege then null;end;
end $$;
rollback;
