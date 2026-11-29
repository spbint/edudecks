set local lock_timeout = '5s';

-- Older installations can create new years without inferring a zone for any existing year.
alter table public.academic_years
  add column if not exists time_zone text,
  add column if not exists time_zone_confirmed_at timestamptz;

do $migration$
begin
  -- A full learning-year authority installation already provides this contract.
  if to_regprocedure('public.mylearna_create_academic_year(uuid,text,text,text,date,date,text,boolean,text,text)') is not null then
    return;
  end if;

  execute $ddl$
    create function public.mylearna_create_academic_year(
      p_family_id uuid, p_title text, p_country_code text, p_jurisdiction_code text,
      p_starts_on date, p_ends_on date, p_time_zone text, p_confirm_time_zone boolean,
      p_week_start text default 'monday', p_notes text default null
    ) returns setof public.academic_years
    language plpgsql security invoker set search_path = '' as $body$
    begin
      if auth.uid() is null or not coalesce(public.is_family_member(p_family_id), false) then
        raise exception 'Family workspace unavailable.' using errcode = '42501';
      end if;
      if nullif(btrim(p_title), '') is null or p_starts_on is null or p_ends_on is null or p_ends_on <= p_starts_on then
        raise exception 'Choose a timetable name and valid dates.' using errcode = '23514';
      end if;
      if p_confirm_time_zone is not true or not exists (
        select 1 from pg_catalog.pg_timezone_names where name = btrim(p_time_zone)
      ) then
        raise exception 'Confirm a valid time zone.' using errcode = '23514';
      end if;

      perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('academic-year:' || p_family_id::text, 0));
      if exists (select 1 from public.academic_years where family_id = p_family_id
                 and starts_on <= p_ends_on and ends_on >= p_starts_on) then
        raise exception 'These dates overlap an existing learning year.' using errcode = '23514';
      end if;
      return query
        insert into public.academic_years
          (family_id, title, country_code, jurisdiction_code, starts_on, ends_on, time_zone,
           time_zone_confirmed_at, week_start, notes, created_by_user_id)
        values (p_family_id, btrim(p_title), nullif(btrim(p_country_code),''), nullif(btrim(p_jurisdiction_code),''),
                p_starts_on, p_ends_on, btrim(p_time_zone), now(), coalesce(nullif(btrim(p_week_start),''),'monday'),
                nullif(btrim(p_notes),''), auth.uid())
        returning *;
    end;
    $body$
  $ddl$;
  revoke all on function public.mylearna_create_academic_year(uuid,text,text,text,date,date,text,boolean,text,text) from public, anon;
  grant execute on function public.mylearna_create_academic_year(uuid,text,text,text,date,date,text,boolean,text,text) to authenticated;
end;
$migration$;
notify pgrst, 'reload schema';
