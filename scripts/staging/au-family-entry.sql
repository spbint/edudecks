-- Staging only. New Homeschool profiles, including direct API inserts.
-- Existing profiles, invitations and account sign-in remain unchanged.
create function public.mylearna_require_au_family_entry()
returns trigger language plpgsql security invoker set search_path = '' as $guard$
begin
  if new.country_code is distinct from 'AU' or new.jurisdiction_code is null
     or new.jurisdiction_code not in ('ACT','NSW','NT','QLD','SA','TAS','VIC','WA') then
    raise exception 'Choose an Australian state or territory to create a family profile.'
      using errcode='23514', constraint='mylearna_au_family_entry';
  end if;
  return new;
end;
$guard$;
revoke all on function public.mylearna_require_au_family_entry() from public, anon, authenticated;
create trigger mylearna_require_au_family_entry before insert on public.family_profiles
for each row execute function public.mylearna_require_au_family_entry();
