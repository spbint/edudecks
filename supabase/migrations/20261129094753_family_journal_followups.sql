create table public.evidence_entry_followups (
  id uuid primary key default gen_random_uuid(),
  evidence_entry_id uuid not null references public.evidence_entries(id) on delete cascade,
  observed_on date not null,
  voice text not null check (voice in ('parent','learner')),
  note text not null check (char_length(btrim(note)) between 1 and 3000),
  created_by_user_id uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);

create index evidence_entry_followups_entry_date_idx on public.evidence_entry_followups
  (evidence_entry_id, observed_on, created_at, id);

alter table public.evidence_entry_followups enable row level security;

create policy journal_followup_read on public.evidence_entry_followups
  for select to authenticated using (exists (
    select 1 from public.evidence_entries e
    where e.id = evidence_entry_id and e.include_in_portfolio and public.is_family_member(e.family_id)
  ));

create policy journal_followup_add on public.evidence_entry_followups
  for insert to authenticated with check (created_by_user_id = (select auth.uid()) and exists (
    select 1 from public.evidence_entries e
    where e.id = evidence_entry_id and e.include_in_portfolio and public.is_family_member(e.family_id)
  ));

revoke all on public.evidence_entry_followups from public, anon, authenticated;
grant select on public.evidence_entry_followups to authenticated;
grant insert (id, evidence_entry_id, observed_on, voice, note) on public.evidence_entry_followups to authenticated;
