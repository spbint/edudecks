-- Secondary observations for two fixed Scottish Government guidance editions.
-- SHA-256 of visible text is the same algorithm used by the primary watcher.
begin;
do $guard$
begin
 if strpos(pg_get_functiondef('authority_enrolment_private.dispatch_watch()'::regprocedure),'owvxggviughmpursepof.supabase.co')=0 then raise exception 'Staging only';end if;
end $guard$;
create table authority_enrolment_private.secondary_html_28(
 job bigint not null,source_id text not null,body_sha256 text not null check(body_sha256 ~ '^[0-9a-f]{64}$'),
 links_sha256 text not null check(links_sha256 ~ '^[0-9a-f]{64}$'),
 primary key(job,source_id),
 foreign key(job,source_id) references authority_enrolment_private.secondary_https_27(job,source_id)
);
revoke all on authority_enrolment_private.secondary_html_28 from public,anon,authenticated,service_role;
create function authority_enrolment_private.collect_scotland_28(p_job bigint,p_run bigint,p_commit text,p_lines jsonb)
returns integer language plpgsql security invoker set search_path=pg_catalog as $fn$
declare pin record; line text; seen timestamptz; tail text; parts text[]; n integer:=0;
begin
 if p_job<=0 or p_run<=0 or p_commit !~ '^[0-9a-f]{40}$' or jsonb_typeof(p_lines)<>'array' or jsonb_array_length(p_lines)<>2 then raise exception 'Invalid batch';end if;
 lock table authority_enrolment_private.secondary_https_27 in share row exclusive mode;
 insert into authority_enrolment_private.secondary_runs_28 values(p_job,p_run,p_commit) on conflict(job) do nothing;
 if not exists(select from authority_enrolment_private.secondary_runs_28 where job=p_job and run_id=p_run and commit_sha=p_commit) then raise exception 'Receipt mismatch';end if;
 for pin in select * from (values
 ('GB-SCT-CONTACT-KB',1,'https://www.gov.scot/publications/home-education-guidance-2/pages/4/','696351887555040d0e17e33797ca34af14e853ed0af381693d3b49e3f3b0ed3e'),
 ('GB-SCT-KB',2,'https://www.gov.scot/publications/home-education-guidance-2/pages/3/','2728a11960fd97469f7661ece97f909c0cd8952b6adf32bdb4079aacb19ec2af')
 ) p(id,v,url,expected) loop
 if not exists(select from authority_enrolment_private.watch_groups g where (g.jurisdiction,g.source_id,g.version,g.url)=('GB-SCT',pin.id,pin.v,pin.url)) then raise exception 'Source edition changed';end if;
 select value into strict line from jsonb_array_elements_text(p_lines) where split_part(value,' ',2)='P28' and split_part(value,' ',3)=pin.id;
 if line !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}[.][0-9]{1,9}Z P28 ' or line ~ '[[:cntrl:]]' then raise exception 'Invalid record';end if;
 seen:=split_part(line,' ',1)::timestamptz;
 if seen not between now()-interval '30 minutes' and now()+interval '30 seconds' or exists(select from authority_enrolment_private.secondary_https_27 where source_id=pin.id and observed>=seen) then raise exception 'Stale or duplicate';end if;
 tail:=substr(line,length(split_part(line,' ',1)||' P28 '||pin.id||' ')+1);
 parts:=regexp_match(tail,'^HTML ([0-9]{1,7}) ([0-9a-f]{64}) ([0-9a-f]{64}) ([0-9a-f]{64}) ([0-9]{1,7}) (true|false)$');
 if parts is null and tail !~ '^(HTTP [0-9]{3}|Unavailable|Unexpected MIME)$' then raise exception 'Unknown record';end if;
 insert into authority_enrolment_private.secondary_https_27(job,jurisdiction,source_id,version,url,observed,result,digest)
 values(p_job,'GB-SCT',pin.id,pin.v,pin.url,seen,case when parts is null then 'unavailable' when parts[1]::int between 350 and 5000000 and parts[3]=pin.expected and parts[5]::int>=350 and parts[6]='true' then 'matched' else 'different' end,parts[3]);
 if parts is not null then insert into authority_enrolment_private.secondary_html_28 values(p_job,pin.id,parts[2],parts[4]);end if;
 n:=n+1;
 end loop;
 if (select max(observed)-min(observed) from authority_enrolment_private.secondary_https_27 where job=p_job)>interval '5 minutes' then raise exception 'Mixed jobs';end if;
 return n;
end $fn$;
revoke all on function authority_enrolment_private.collect_scotland_28(bigint,bigint,text,jsonb) from public,anon,authenticated,service_role;
create function authority_enrolment_private.collect_five_28(p_job bigint,p_run bigint,p_commit text,p_raw jsonb,p_text jsonb)
returns integer language plpgsql security invoker set search_path=pg_catalog as $fn$
declare n integer;
begin
 n:=authority_enrolment_private.collect_secondary_28(p_job,p_run,p_commit,p_raw);
 return n+authority_enrolment_private.collect_scotland_28(p_job,p_run,p_commit,p_text);
end $fn$;
revoke all on function authority_enrolment_private.collect_five_28(bigint,bigint,text,jsonb,jsonb) from public,anon,authenticated,service_role;
commit;
