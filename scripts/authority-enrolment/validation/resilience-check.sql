begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare org uuid:=gen_random_uuid(); ticket uuid:=gen_random_uuid(); n bigint; m bigint; item jsonb; alt bigint;
begin
 if has_table_privilege('authenticated','source_actions','insert') or
 has_function_privilege('authenticated','recovery_report(uuid)','execute') then raise exception 'Private recovery data exposed';end if;
 insert into organisations(id,name) values(org,'Source checks');
 insert into watch_runs(receipt,issued,shard) values(sha256(uuid_send(org)),now()-interval '6 hours',5) returning id into n;
 insert into watch_log(run_id,jurisdiction,source_id,version,outcome,detail) values
 (n,'US-HI','US-HI-FILING-KB',1,'failed','HTTP 404'),(n,'US-WI','US-WI-HOMER-KB',1,'failed','Request timed out');
 insert into watch_runs(receipt,shard,retry_of) values(sha256(uuid_send(ticket)),5,n) returning id into m;
 item:=public.authority_watch_claim(ticket);
 if jsonb_array_length(item->'sources') is distinct from 1 or item#>>'{sources,0,source_id}' is distinct from 'US-WI-HOMER-KB'
 or public.authority_watch_record(m,'[{"jurisdiction":"US-HI","source_id":"US-HI-FILING-KB","version":1,"detail":"HTTP 404"}]')<>0
 then raise exception 'Retry scope';end if;
 insert into watch_runs(receipt,shard) values(sha256(uuid_send(gen_random_uuid())),4) returning id into alt;
 insert into watch_log(run_id,jurisdiction,source_id,version,outcome) values(alt,'US-HI','US-HI-ASSURANCE-KB',1,'baseline');
 select x into item from jsonb_array_elements(recovery_report(org)) x where x->>'source'='US-HI-FILING-KB';
 if item->>'urgent' is distinct from 'true' or not (item->'options' @> '[{"source":"US-HI-ASSURANCE-KB","eligible":true}]')
 then raise exception 'Missing candidate %',item;end if;
 insert into source_actions(authority_id,jurisdiction,source_id,version,run_id,actor,operation,reason,alternate,edition,checked_run,alternate_baseline)
 values(org,'US-HI','US-HI-FILING-KB',1,n,org,'verify','Check filing only','US-HI-ASSURANCE-KB',1,alt,alt);
 if not recovery_report(org) @> '[{"source":"US-HI-FILING-KB","state":"Verified fallback","urgent":true}]'
 or recovery_report(gen_random_uuid()) @> '[{"state":"Verified fallback"}]' then raise exception 'Fallback isolation';end if;
 insert into watch_runs(receipt,shard) values(sha256(uuid_send(gen_random_uuid())),4) returning id into alt;
 insert into watch_log(run_id,jurisdiction,source_id,version,outcome) values(alt,'US-HI','US-HI-ASSURANCE-KB',1,'changed');
 if not recovery_report(org) @> '[{"source":"US-HI-FILING-KB","state":"Recheck"}]' then raise exception 'Changed fallback';end if;
end $$;
rollback;
