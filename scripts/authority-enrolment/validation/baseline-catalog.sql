with objects as (
select 'column' kind,table_name||'.'||column_name id,concat_ws('|',udt_name,is_nullable,is_identity,ordinal_position,column_default) val from information_schema.columns where table_schema='authority_enrolment_private'
union all select 'relation',relname,relkind::text||relrowsecurity::text from pg_class where relnamespace='authority_enrolment_private'::regnamespace and relkind in ('r','v')
union all select 'function',n.nspname||'.'||proname||'('||oidvectortypes(proargtypes)||')',concat_ws('|',prosecdef,provolatile,proconfig::text,prosrc) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='authority_enrolment_private' or (n.nspname='public' and left(proname,10)='authority_')
union all select 'constraint',c.relname||'.'||conname,pg_get_constraintdef(t.oid) from pg_constraint t join pg_class c on c.oid=t.conrelid where t.connamespace='authority_enrolment_private'::regnamespace
union all select 'index',indexname,indexdef from pg_indexes where schemaname='authority_enrolment_private'
union all select 'policy',tablename||'.'||policyname,concat_ws('|',cmd,qual,with_check) from pg_policies where schemaname='authority_enrolment_private')
select kind,id,md5(regexp_replace(val,'[[:space:]]+',' ','g')) sig from objects order by kind,id;
