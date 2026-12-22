-- Stage-only. Keep the existing project endpoint, advisory locks, tickets and grants.
do $routing$
declare name text; definition text; current_header text:='''x-watch-ticket'',ticket'; region_header text:='''x-region'',''us-east-1'',';
begin
 if not exists(select 1 from pg_namespace where nspname='authority_enrolment_private') then raise exception 'Missing watch schema'; end if;
 foreach name in array array['dispatch_watch()','dispatch_coverage(integer)','dispatch_retry(integer)'] loop
  select pg_get_functiondef(('authority_enrolment_private.'||name)::regprocedure) into strict definition;
  if strpos(definition,'https://owvxggviughmpursepof.supabase.co/functions/v1/governance-watch')=0 or strpos(definition,current_header)=0 then raise exception 'Unexpected staging dispatcher %', name; end if;
  if strpos(definition,region_header||current_header)>0 then continue; end if;
  if strpos(definition,'''x-region''')>0 then raise exception 'Region already configured'; end if;
  execute replace(definition,current_header,region_header||current_header);
 end loop;
end $routing$;
