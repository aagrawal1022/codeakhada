-- Learners ask their own doubts on a concept section (issue #35).
-- Curated doubts stay in the repo; this table holds what learners asked, the owner's answer,
-- and whether it was merged into content. Guests are authenticated (anonymous) users, so
-- user_id is set for them too; it becomes null only if the profile is deleted.
create type public.doubt_submission_status as enum ('submitted', 'answered', 'merged', 'dismissed');

create table public.doubt_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  concept_slug text not null check (concept_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  section_id text not null check (section_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  question text not null check (char_length(question) between 10 and 500),
  status public.doubt_submission_status not null default 'submitted',
  -- The owner's reply. Visible to the asker only once status is 'answered' or 'merged';
  -- while status is 'submitted' it may hold an AI draft the owner has not approved.
  answer text,
  answered_at timestamptz,
  created_at timestamptz not null default now()
);

create index doubt_submissions_queue_idx on public.doubt_submissions (status, created_at desc);
create index doubt_submissions_user_concept_idx on public.doubt_submissions (user_id, concept_slug);

alter table public.doubt_submissions enable row level security;

-- Defence in depth: the app writes through Server Actions with the service role after a
-- session check and rate limit. Clients could at most insert their own and read their own.
grant select on public.doubt_submissions to authenticated;
grant insert (user_id, concept_slug, section_id, question) on public.doubt_submissions to authenticated;

create policy "users read own doubt submissions"
  on public.doubt_submissions for select
  to authenticated
  using (user_id = auth.uid());

create policy "users submit own doubts"
  on public.doubt_submissions for insert
  to authenticated
  with check (user_id = auth.uid());

comment on table public.doubt_submissions is 'Doubts learners asked on a concept section; answered from the admin queue, optionally merged into content.';
