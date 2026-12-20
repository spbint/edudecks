-- No identities or sessions. Exercise the anonymous boundary on the local cluster.
begin;
do $$
declare fn text;
begin
 foreach fn in array array['public.authority_evidence_context(uuid)','public.authority_share_evidence_map(uuid,jsonb,uuid,jsonb,text,jsonb)'] loop
  if has_function_privilege('anon',fn,'execute') or has_function_privilege('service_role',fn,'execute')
   or not has_function_privilege('authenticated',fn,'execute') then raise exception 'Incorrect grant %',fn;end if;
 end loop;
 if (select prosecdef from pg_proc where oid='public.authority_share_evidence_map(uuid,jsonb,uuid,jsonb,text,jsonb)'::regprocedure)
 then raise exception 'Portfolio access must use the caller role';end if;
 begin
  perform public.authority_evidence_context(gen_random_uuid());
  raise exception 'Unverified read';
 exception when insufficient_privilege then null;end;
 begin
  perform public.authority_share_evidence_map(gen_random_uuid(),'{}',gen_random_uuid(),'[]','test','[]');
  raise exception 'Empty submission accepted';
 exception when invalid_parameter_value then null;end;
end $$;
rollback;
