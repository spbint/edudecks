-- Run after migrations. This contract test reads metadata only.
do $$
declare
  source text := pg_get_functiondef('public.authority_review_connection(uuid,text,uuid,uuid,text,text)'::regprocedure);
  rel regclass;
begin
  foreach rel in array array['public.family_members'::regclass,'public.learners'::regclass] loop
    if not exists (
      select 1 from pg_constraint c join pg_attribute a on a.attrelid=c.conrelid and c.conkey=array[a.attnum]
      where c.contype='f' and c.conrelid=rel and a.attname='family_id' and c.confrelid='public.family_profiles'::regclass
    ) then raise exception 'Review the guardian lookup for %',rel; end if;
  end loop;
  if source like '%public.families %' or regexp_count(source,'public[.]family_profiles\M') < 2 then
    raise exception 'Both guardian and learner lookups must use Homeschool family profiles';
  end if;
end $$;
