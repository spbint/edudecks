-- Staging, private audit only. Keep the source ledger and approval path untouched.
begin;
do $guard$
begin
 if strpos(pg_get_functiondef('authority_enrolment_private.dispatch_watch()'::regprocedure),'owvxggviughmpursepof.supabase.co')=0
 then raise exception 'Staging only';end if;
end $guard$;
create table authority_enrolment_private.secondary_https_27(
 job bigint not null check(job>0), jurisdiction text not null, source_id text not null,version integer not null,
 url text not null,observed timestamptz not null, recorded timestamptz not null default now(),
 result text not null check(result in ('matched','different','unavailable')), digest text,
 primary key(job,source_id),unique(source_id,observed),
 check(digest is null or digest ~ '^[0-9a-f]{64}$')
);
alter table authority_enrolment_private.secondary_https_27 enable row level security;
revoke all on authority_enrolment_private.secondary_https_27 from public,anon,authenticated,service_role;
-- Only the privileged staging collector may pass verified GitHub job output.
-- Job identity is checked by the connector. This parser independently checks the data.
create function authority_enrolment_private.collect_secondary_27(p_job bigint,p_lines jsonb)
returns integer language plpgsql security invoker set search_path='' as $fn$
declare pin record; line text; seen timestamptz; parts text[]; n int:=0; tail text;
begin
 if jsonb_typeof(p_lines) is distinct from 'array' or jsonb_array_length(p_lines)<>3 or length(p_lines::text)>3300 then raise exception 'Expected one complete batch';end if;
 for pin in select * from (values
 ('US-CT','US-CT-ROUTE-KB',1,'https://www.cga.ct.gov/2026/act/Pa/pdf/2026PA-00037-R00HB-05468-PA.PDF','application/pdf',154731,'14e78ca905a902612a9310ec6d0e8ca41220fa59316ac473c78cd800db86d3ef'),
 ('US-NY','US-NY-9',1,'https://www.nysed.gov/nonpublic-schools/home-instruction','text/html',62685,'53223e3df26bf2d04ca521a80da64999f27e92618381d3be3385a5b82eae9e38'),
 ('US-NY','US-NY-QA-KB',1,'https://www.nysed.gov/nonpublic-schools/home-instruction-questions-and-answers','text/html',93347,'7241b45c3dbdad9fa0e0eb093a56285c2af0441808ca0dfb0f8983604a7228b7')
 ) p(j,id,v,url,mime,bytes,expected)
 loop
  if not exists(select from authority_enrolment_private.watch_groups g where
   (g.jurisdiction,g.source_id,g.version,g.url)=(pin.j,pin.id,pin.v,pin.url)) then raise exception 'Source edition changed';end if;
  select value into strict line from jsonb_array_elements_text(p_lines)
   where split_part(value,' ',2)='PUBLIC26' and split_part(value,' ',3)=pin.url;
  if line !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}[.][0-9]{1,9}Z PUBLIC26 ' or line ~ '[[:cntrl:]]' then raise exception 'Invalid record';end if;
  seen:=split_part(line,' ',1)::timestamptz;
  if seen not between now()-interval '30 minutes' and now()+interval '30 seconds' or exists(
   select from authority_enrolment_private.secondary_https_27 where source_id=pin.id and observed>=seen
  ) then raise exception 'Stale or repeated observation';end if;
  tail:=substr(line,length(split_part(line,' ',1)||' PUBLIC26 '||pin.url||' ')+1);
  parts:=regexp_match(tail,'^200 ([a-z/-]+) ([0-9]{1,7}) ([0-9a-f]{64}) content=(True|False)$');
  if parts is null and tail !~ '^(unavailable .+|HTTP [0-9]{3})$' then raise exception 'Unknown record';end if;
  insert into authority_enrolment_private.secondary_https_27(job,jurisdiction,source_id,version,url,observed,result,digest)
  values(p_job,pin.j,pin.id,pin.v,pin.url,seen,case when parts is null then 'unavailable'
    when parts[1]=pin.mime and parts[2]::int=pin.bytes and parts[3]=pin.expected and parts[4]='True' then 'matched'
    else 'different' end,parts[3]);
  n:=n+1;
 end loop;
 if (select max(observed)-min(observed) from authority_enrolment_private.secondary_https_27 where job=p_job)>interval '5 minutes' then raise exception 'Mixed jobs';end if;
 return n;
end $fn$;
revoke all on function authority_enrolment_private.collect_secondary_27(bigint,jsonb) from public,anon,authenticated,service_role;
create view authority_enrolment_private.secondary_live_27 with (security_invoker=true) as
 select distinct on (a.source_id) a.source_id,a.jurisdiction,a.version,a.url,a.job,a.observed,a.digest,
 case when a.observed<now()-interval '30 hours' then 'expired' else a.result end result
 from authority_enrolment_private.secondary_https_27 a join authority_enrolment_private.watch_groups g
 using(jurisdiction,source_id,version,url) order by a.source_id,a.observed desc;
revoke all on authority_enrolment_private.secondary_live_27 from public,anon,authenticated,service_role;
do $patch$
declare src text; marker text:='select s.*,h.observed,h.outcome,h.detail,';
begin
 src:=pg_get_functiondef('public.authority_surveillance(uuid,jsonb)'::regprocedure);
 if strpos(src,marker)=0 or strpos(src,'secondary_live_27')>0 then raise exception 'Unexpected register';end if;
 execute replace(src,marker,marker||$extra$
  (select jsonb_build_object('job',b.job::text,'observed',b.observed,'digest',b.digest,'result',b.result)
   from authority_enrolment_private.secondary_live_27 b where
   (s.jurisdiction,s.source_id,s.version,s.url)=(b.jurisdiction,b.source_id,b.version,b.url)) as secondary,
 $extra$);
end $patch$;
commit;
