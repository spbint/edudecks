begin;
do $$
declare fn text:='public.authority_review_assessment(uuid,uuid,integer,text,uuid,jsonb,jsonb)';
begin
 if has_function_privilege('anon',fn,'execute') or has_function_privilege('service_role',fn,'execute')
 or not has_function_privilege('authenticated',fn,'execute') then raise exception 'Wrong assessment grants';end if;
 begin
  perform public.authority_review_assessment(gen_random_uuid(),gen_random_uuid(),0);
  raise exception 'Unsigned assessment';
 exception when insufficient_privilege then null;end;
 begin
  perform public.authority_review_assessment(gen_random_uuid(),gen_random_uuid(),0,'approve');
  raise exception 'Registration action accepted';
 exception when invalid_parameter_value then null;end;
end $$;
rollback;
