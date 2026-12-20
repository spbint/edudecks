-- Install separately on intelligence-staging only after deploying governance-watch.
create extension if not exists pg_cron;
create or replace function authority_enrolment_private.dispatch_watch() returns bigint language plpgsql set search_path='' as $$
declare ticket uuid:=gen_random_uuid();
begin
 perform pg_advisory_xact_lock(hashtextextended('governance-watch',0));
 if exists(select from authority_enrolment_private.watch_runs where issued>now()-interval '5 minutes') then return null;end if;
 insert into authority_enrolment_private.watch_runs(receipt) values(sha256(uuid_send(ticket)));
 return net.http_post(url:='https://owvxggviughmpursepof.supabase.co/functions/v1/governance-watch',
  headers:=jsonb_build_object('Content-Type','application/json','x-watch-ticket',ticket),body:='{}'::jsonb,timeout_milliseconds:=65000);
end $$;
revoke all on function authority_enrolment_private.dispatch_watch() from public,anon,authenticated,service_role;
select cron.schedule('governance-source-watch','17 18 * * *','select authority_enrolment_private.dispatch_watch()');
