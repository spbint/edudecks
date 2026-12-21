begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); rec jsonb; n bigint;
begin
 insert into organisations(id,name) values(a,'Research A'),(b,'Research B');
 if jsonb_array_length(coverage(a))<>63 or (select count(*) from watch_groups)<>108
 or (select count(*) from jurisdictions where country='US' and kind='district' and code='US-DC')<>1
 or (select count(*) from jsonb_array_elements(coverage(a)) j where j->>'preview'='true')<>63
 or exists(select from framework_sources f join legal_sources l using(jurisdiction,source_id,version) where f.source_id like '%-KB' and l.status<>'reference' and not (f.source_id='GB-WLS-REFORM-KB' and l.status='watch'))
 or exists(select from watch_groups group by shard having count(*)>20)
 or exists(select from knowledge_editions where commencement=researched) then raise exception 'Coverage mismatch';end if;
 if has_function_privilege('anon','public.authority_knowledge(uuid,jsonb)','execute')
 or has_table_privilege('authenticated','knowledge_reviews','select') then raise exception 'Review access';end if;
 begin perform public.authority_knowledge(a,'{}');raise exception 'Unsigned';exception when insufficient_privilege then null;end;
 insert into knowledge_reviews values(b,'US-DC',2,1,a,default,'manual','Reviewed original filing section',null);
 if current_date<date '2027-03-20' and not exists(select from jsonb_array_elements(coverage(b)) j
 where j->>'jurisdiction'='US-DC' and j->>'confidence'='Manually checked' and j->>'health'='Pending')
 then raise exception 'Manual status lost';end if;
 insert into watch_runs(receipt,shard) select sha256(uuid_send(a)),shard from watch_groups where source_id='US-DC-KB' returning id into n;
 rec:=public.authority_watch_claim(a);
 if not exists(select from jsonb_array_elements(rec->'sources') s where s->>'source_id'='US-DC-KB') then raise exception 'Batch missing';end if;
 insert into watch_log(run_id,jurisdiction,source_id,version,outcome) values(n,'US-DC','US-DC-KB',2,'baseline');
 insert into knowledge_reviews values(a,'US-DC',2,1,b,default,'checked','Offline research',n);
 if not exists(select from jsonb_array_elements(coverage(a)) s where s->>'jurisdiction'='US-DC' and s->>'finding'='checked')
 or exists(select from jsonb_array_elements(coverage(b)) s where s->>'finding'='checked' or s->>'confidence'='Manually checked') then raise exception 'Office isolation';end if;
 insert into watch_runs(receipt) values(sha256(uuid_send(b))) returning id into n;
 insert into watch_log(run_id,jurisdiction,source_id,version,outcome) values(n,'US-DC','US-DC-KB',2,'changed');
 if exists(select from jsonb_array_elements(coverage(a)) s where s->>'confidence'='Registrar checked') then raise exception 'Stale assessment';end if;
 begin delete from knowledge_editions;raise exception 'Mutable';exception when sqlstate 'PT409' then null;end;
end $$;
rollback;
