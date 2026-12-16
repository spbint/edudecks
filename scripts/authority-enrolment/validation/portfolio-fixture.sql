-- Disposable local subset of the existing Homeschool schema. Never run on hosted projects.
create table public.family_members(family_id uuid, user_id uuid, role text, primary key(family_id,user_id));
create table public.learners(id uuid primary key,family_id uuid not null,first_name text,preferred_name text,surname text);
create table public.evidence_entries(id uuid primary key, family_id uuid not null, learner_id uuid not null references public.learners,
   what_happened text, title text, observed_on date default current_date, updated_at timestamptz default clock_timestamp(),
   include_in_portfolio boolean default true,reflection text,attachment_urls jsonb);
create table public.evidence_entry_learner_links(evidence_entry_id uuid references public.evidence_entries,learner_id uuid references public.learners,
   family_id uuid, primary key(evidence_entry_id,learner_id));
alter table public.family_members enable row level security;
alter table public.learners enable row level security;
alter table public.evidence_entries enable row level security;
alter table public.evidence_entry_learner_links enable row level security;
create policy self on public.family_members for select to authenticated using(user_id=auth.uid());
create policy member on public.learners for select to authenticated using(family_id in (select family_id from public.family_members));
create policy member on public.evidence_entries for select to authenticated using(family_id in (select family_id from public.family_members));
create policy member on public.evidence_entry_learner_links for select to authenticated using(family_id in (select family_id from public.family_members));
grant select on public.family_members,public.learners,public.evidence_entries,public.evidence_entry_learner_links to authenticated;
