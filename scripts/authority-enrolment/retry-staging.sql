-- Apply only in intelligence staging. One follow-up per eligible shard after six hours.
create or replace function authority_enrolment_private.dispatch_retry(batch int) returns bigint language plpgsql set search_path='' as $$
declare ticket uuid:=gen_random_uuid(); original bigint;
begin
 if batch not between 0 and 5 then raise invalid_parameter_value;end if;
 select max(run_id) into original from authority_enrolment_private.retry_targets where shard=batch;
 if original is null then return null;end if;
 insert into authority_enrolment_private.watch_runs(receipt,shard,retry_of)
 values(sha256(uuid_send(ticket)),batch,original) on conflict(retry_of) do nothing;
 if not found then return null;end if;
 return net.http_post(url:='https://owvxggviughmpursepof.supabase.co/functions/v1/governance-watch',
  headers:=jsonb_build_object('Content-Type','application/json','x-watch-ticket',ticket),body:='{}'::jsonb,timeout_milliseconds:=65000);
end $$;
revoke all on function authority_enrolment_private.dispatch_retry(int) from public,anon,authenticated,service_role;
select cron.schedule('governance-retry-'||n,'17 '||n||' * * *',
 'select authority_enrolment_private.dispatch_retry('||n||')') from generate_series(0,5) n;
