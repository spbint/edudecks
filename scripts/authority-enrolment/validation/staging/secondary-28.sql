-- Staging, private audit only. Keep the source ledger and approval path untouched.
begin;
do $guard$
begin
 if strpos(pg_get_functiondef('authority_enrolment_private.dispatch_watch()'::regprocedure),'owvxggviughmpursepof.supabase.co')=0
 then raise exception 'Staging only';end if;
end $guard$;
create table authority_enrolment_private.secondary_runs_28(
 job bigint primary key check(job>0), run_id bigint not null unique check(run_id>0),
 commit_sha text not null unique check(commit_sha ~ '^[0-9a-f]{40}$')
);
revoke all on authority_enrolment_private.secondary_runs_28 from public,anon,authenticated,service_role;
create function authority_enrolment_private.collect_secondary_28(p_job bigint,p_run bigint,p_commit text,p_lines jsonb)
returns integer language plpgsql security invoker set search_path=pg_catalog as $fn$
begin
 lock table authority_enrolment_private.secondary_https_27 in share row exclusive mode;
 insert into authority_enrolment_private.secondary_runs_28 values(p_job,p_run,p_commit);
 return authority_enrolment_private.collect_secondary_27(p_job,p_lines);
end $fn$;
revoke all on function authority_enrolment_private.collect_secondary_28(bigint,bigint,text,jsonb) from public,anon,authenticated,service_role;
do $patch$
declare src text; marker text:=$m$'job',b.job::text,$m$;
begin
 src:=pg_get_functiondef('public.authority_surveillance(uuid,jsonb)'::regprocedure);
 if strpos(src,marker)=0 or strpos(src,'secondary_runs_28')>0 then raise exception 'Unexpected register';end if;
 execute replace(src,marker,marker||$extra$
 'run',coalesce((select r.run_id::text from authority_enrolment_private.secondary_runs_28 r where r.job=b.job),'50968872318'),
 $extra$);
end $patch$;
commit;
