-- Explored marks per learner for the Learn section (issue #36).
-- One row per (user, concept, doubt). Slugs refer to content/concepts in the repo; the
-- Server Action validates them against the content graph before writing.
create table public.doubt_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  concept_slug text not null check (concept_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  doubt_slug text not null check (doubt_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  explored_at timestamptz not null default now(),
  primary key (user_id, concept_slug, doubt_slug)
);

create index doubt_progress_concept_idx on public.doubt_progress (concept_slug, doubt_slug);

alter table public.doubt_progress enable row level security;

-- Own rows only. The app writes through a Server Action with the service role after
-- checking the session; these grants are defence in depth, like the rest of 0002.
grant select, insert, delete on public.doubt_progress to authenticated;

create policy "users read own doubt progress"
  on public.doubt_progress for select
  to authenticated
  using (user_id = auth.uid());

create policy "users mark own doubts explored"
  on public.doubt_progress for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "users unmark own doubts"
  on public.doubt_progress for delete
  to authenticated
  using (user_id = auth.uid());

comment on table public.doubt_progress is 'Which doubts a learner has explored; drives coverage on concept pages and profiles.';
