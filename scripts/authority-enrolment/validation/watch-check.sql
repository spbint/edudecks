begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare token uuid; job jsonb; row_data jsonb; state text; i int;
begin
 if has_function_privilege('anon','public.authority_surveillance(uuid,jsonb)','execute')
 or has_function_privilege('authenticated','public.authority_watch_claim(uuid)','execute')
 or has_table_privilege('authenticated','watch_log','select') then raise exception 'Access';end if;
 for i in 1..4 loop
  token:=gen_random_uuid();
  insert into watch_runs(receipt) values(sha256(uuid_send(token)));
  job:=public.authority_watch_claim(token);
  begin perform public.authority_watch_claim(token);raise exception 'Ticket reused';exception when insufficient_privilege then null;end;
  row_data:='{"jurisdiction":"GB-ENG","source_id":"GB-ENG-6","version":1}';
  if i<>3 then row_data:=row_data||jsonb_build_object('digest',repeat(case when i=4 then 'b' else 'a' end,64),'body','school rules','urgent',true);end if;
  perform public.authority_watch_record((job->>'run')::bigint,jsonb_build_array(row_data));
  select outcome into state from watch_log where run_id=(job->>'run')::bigint;
  if state is distinct from (array['baseline','unchanged','failed','changed'])[i] then raise exception 'Bad classification %',state;end if;
 end loop;
 insert into organisations(id,name) values(token,'Local watch check');
 begin
  insert into change_events values(token,2,1,1,'GB-ENG',1,'school','approve',gen_random_uuid(),default,'{"source_id":"GB-ENG-6","version":1}','Clause','Updated text','Reviewed',current_date,current_date,0);
  raise exception 'Unreviewed approval';
 exception when sqlstate 'PT409' then null;end;
 begin perform public.authority_surveillance(gen_random_uuid(),'{}');raise exception 'Unsigned';exception when insufficient_privilege then null;end;
 begin delete from watch_log;raise exception 'Mutable';exception when sqlstate 'PT409' then null;end;
end $$;
rollback;
