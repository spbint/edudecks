-- Pending Scottish pages may use the existing delayed retry once. A 202 is still a failure.
do $guard$
begin
 if strpos(pg_get_functiondef('authority_enrolment_private.dispatch_watch()'::regprocedure),'owvxggviughmpursepof.supabase.co')=0
 or pg_get_viewdef('authority_enrolment_private.retry_targets'::regclass,true) is distinct from $old$ SELECT l.run_id,
    l.jurisdiction,
    l.source_id,
    l.version,
    r.shard
   FROM authority_enrolment_private.watch_log l
     JOIN authority_enrolment_private.watch_runs r ON r.id = l.run_id
     JOIN authority_enrolment_private.watch_groups g USING (jurisdiction, source_id, version, shard)
  WHERE r.retry_of IS NULL AND l.outcome = 'failed'::text AND (l.detail = ANY (ARRAY['Request timed out'::text, 'DNS lookup failed'::text, 'Network or timeout'::text, 'HTTP 408'::text, 'HTTP 500'::text, 'HTTP 502'::text, 'HTTP 504'::text])) AND r.issued >= (now() - '16:00:00'::interval) AND r.issued <= (now() - '04:00:00'::interval) AND NOT (EXISTS ( SELECT
           FROM authority_enrolment_private.watch_runs n
          WHERE n.shard = r.shard AND n.id > r.id AND n.retry_of IS NULL));$old$ then raise exception 'Unexpected staging baseline';end if;
end $guard$;
create or replace view authority_enrolment_private.retry_targets with (security_invoker=true) as
 SELECT l.run_id,
    l.jurisdiction,
    l.source_id,
    l.version,
    r.shard
   FROM authority_enrolment_private.watch_log l
     JOIN authority_enrolment_private.watch_runs r ON r.id = l.run_id
     JOIN authority_enrolment_private.watch_groups g USING (jurisdiction, source_id, version, shard)
  WHERE r.retry_of IS NULL AND l.outcome = 'failed'::text AND ((l.detail='HTTP 202' AND g.jurisdiction='GB-SCT' AND (g.source_id,g.version,g.url) in (
 ('GB-SCT-KB',2,'https://www.gov.scot/publications/home-education-guidance-2/pages/3/'),
 ('GB-SCT-CONTACT-KB',1,'https://www.gov.scot/publications/home-education-guidance-2/pages/4/'))) OR l.detail = ANY (ARRAY['Request timed out'::text, 'DNS lookup failed'::text, 'Network or timeout'::text, 'HTTP 408'::text, 'HTTP 500'::text, 'HTTP 502'::text, 'HTTP 504'::text])) AND r.issued >= (now() - '16:00:00'::interval) AND r.issued <= (now() - '04:00:00'::interval) AND NOT (EXISTS ( SELECT
           FROM authority_enrolment_private.watch_runs n
          WHERE n.shard = r.shard AND n.id > r.id AND n.retry_of IS NULL));
revoke all on authority_enrolment_private.retry_targets from public,anon,authenticated,service_role;
