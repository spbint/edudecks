-- Staging only. Keep the 18:17 UTC legacy check and distribute the additional sources across five more hours.
create or replace function authority_enrolment_private.dispatch_coverage(batch int) returns bigint language plpgsql set search_path='' as $$
declare ticket uuid:=gen_random_uuid();
begin
 if batch not between 1 and 5 then raise invalid_parameter_value;end if;
 perform pg_advisory_xact_lock(hashtextextended('coverage:'||batch::text,0));
 if exists(select from authority_enrolment_private.watch_runs where shard=batch and issued>now()-interval '5 minutes') then return null;end if;
 insert into authority_enrolment_private.watch_runs(receipt,shard) values(sha256(uuid_send(ticket)),batch);
 return net.http_post(url:='https://owvxggviughmpursepof.supabase.co/functions/v1/governance-watch',
  headers:=jsonb_build_object('Content-Type','application/json','x-watch-ticket',ticket),body:='{}'::jsonb,timeout_milliseconds:=65000);
end $$;
revoke all on function authority_enrolment_private.dispatch_coverage(int) from public,anon,authenticated,service_role;
select cron.schedule('governance-coverage-'||n,'17 '||(18+n)||' * * *',
 'select authority_enrolment_private.dispatch_coverage('||n||')') from generate_series(1,5) n;
