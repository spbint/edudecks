begin;
set local search_path=authority_enrolment_private,pg_catalog;
do $$
declare report jsonb:=regulatory_register(gen_random_uuid());
begin
 if jsonb_array_length(report)<>63 or (select count(distinct region) from statutory_checks())<>63
  or has_function_privilege('authenticated','statutory_checks()','execute')
  or (select sum((r#>>'{audit,total}')::int) from jsonb_array_elements(report) r)<>522
  or (select count(*) from statutory_checks() where finding='Gap')<>5
  or (select count(*) from statutory_checks() where finding='Verify')<>12
  or exists(select from jsonb_array_elements(report) r where r#>>'{audit,checkpoint,label}' is null
    or r#>>'{audit,enforceable}' is distinct from 'false'
    or not (r#>'{audit,refs}' @> jsonb_build_array(jsonb_build_object('id',r#>>'{audit,checkpoint,source}')))
    or (r#>>'{audit,checkpoint,finding}'<>'Match' and
        (r#>>'{audit,stage}'<>'Investigate' or jsonb_array_length(r#>'{audit,holds}')=0)))
 then raise exception 'Invalid statutory scope, evidence or hold';end if;
end $$;
rollback;
