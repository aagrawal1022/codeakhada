-- CodeAkhada initial schema.
-- Day boundary is 00:00 UTC everywhere. challenge_date is a UTC calendar date.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.question_type as enum ('mcq', 'code_output', 'subjective', 'design');
create type public.question_status as enum ('draft', 'ready', 'archived');
create type public.challenge_status as enum ('draft', 'published');
create type public.grading_status as enum ('pending', 'graded', 'failed');

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
-- Today's challenge date in UTC. Used by RLS and views so the boundary lives in one place.
create or replace function public.today_utc()
returns date
language sql
stable
as $$
  select (now() at time zone 'utc')::date;
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9][a-z0-9-]{2,23}$'),
  display_name text,
  avatar_url text,
  is_guest boolean not null default true,
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Random, pronounceable-enough guest handle such as akhada-7f3k. Retries on collision.
create or replace function public.generate_handle()
returns text
language plpgsql
as $$
declare
  alphabet constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  candidate text;
  i int;
begin
  loop
    candidate := 'akhada-';
    for i in 1..4 loop
      candidate := candidate || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.profiles where handle = candidate);
  end loop;
  return candidate;
end;
$$;

-- Create a profile for every new auth user (anonymous or Google).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, handle, display_name, avatar_url, is_guest)
  values (
    new.id,
    public.generate_handle(),
    nullif(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'), ''),
    nullif(new.raw_user_meta_data ->> 'avatar_url', ''),
    coalesce(new.is_anonymous, false)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- When a guest links Google, the auth user stops being anonymous. Promote the profile.
create or replace function public.handle_user_linked()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(old.is_anonymous, false) and not coalesce(new.is_anonymous, false) then
    update public.profiles
    set is_guest = false,
        display_name = coalesce(display_name, nullif(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'), '')),
        avatar_url = coalesce(avatar_url, nullif(new.raw_user_meta_data ->> 'avatar_url', ''))
    where id = new.id;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_linked
  after update of is_anonymous on auth.users
  for each row execute function public.handle_user_linked();

-- ---------------------------------------------------------------------------
-- Questions (content). Answers live in a separate table with no client access.
-- ---------------------------------------------------------------------------
create table public.questions (
  id uuid primary key default gen_random_uuid(),
  type public.question_type not null,
  topic text not null,
  difficulty smallint not null default 3 check (difficulty between 1 and 5),
  prompt text not null,
  code text,
  language text,
  -- mcq only: [{ "key": "A", "text": "..." }, ...]
  options jsonb,
  default_points smallint not null default 15 check (default_points > 0),
  status public.question_status not null default 'draft',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint questions_mcq_has_options check ((type = 'mcq') = (options is not null))
);

create index questions_status_type_idx on public.questions (status, type);

create trigger questions_set_updated_at
  before update on public.questions
  for each row execute function public.set_updated_at();

create table public.question_answers (
  question_id uuid primary key references public.questions (id) on delete cascade,
  -- mcq
  correct_option text,
  -- code_output: any of these, compared after normalisation
  accepted_outputs text[],
  case_sensitive boolean not null default false,
  -- subjective / design: what the AI grader scores against
  rubric text,
  model_answer text,
  explanation text not null default '',
  updated_at timestamptz not null default now()
);

create trigger question_answers_set_updated_at
  before update on public.question_answers
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Daily challenges
-- ---------------------------------------------------------------------------
create table public.challenges (
  challenge_date date primary key,
  title text,
  status public.challenge_status not null default 'draft',
  published_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.challenge_questions (
  challenge_date date not null references public.challenges (challenge_date) on delete cascade,
  question_id uuid not null references public.questions (id) on delete restrict,
  position smallint not null check (position between 1 and 10),
  points smallint not null check (points > 0),
  primary key (challenge_date, question_id),
  unique (challenge_date, position)
);

-- ---------------------------------------------------------------------------
-- Attempts
-- ---------------------------------------------------------------------------
create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  challenge_date date not null references public.challenges (challenge_date) on delete cascade,
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  time_taken_ms integer check (time_taken_ms >= 0),
  -- mcq + code_output, computed at submit
  auto_score integer not null default 0,
  -- subjective/design from the AI grader; null until graded
  ai_score integer,
  total_score integer generated always as (auto_score + coalesce(ai_score, 0)) stored,
  grading_status public.grading_status not null default 'pending',
  -- one attempt per user per day, enforced here, not in application code
  unique (user_id, challenge_date)
);

create index submissions_date_score_idx on public.submissions (challenge_date, total_score desc, time_taken_ms asc);

create table public.submission_answers (
  submission_id uuid not null references public.submissions (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  answer text,
  score smallint,
  -- { "strengths": [], "gaps": [], "feedback": "" } from the grader
  ai_feedback jsonb,
  graded_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (submission_id, question_id)
);

create trigger submission_answers_set_updated_at
  before update on public.submission_answers
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Views. Definer views on purpose: they expose exactly the slice that is public.
-- ---------------------------------------------------------------------------

-- Daily leaderboard for closed days only.
create view public.leaderboard_daily
with (security_invoker = false) as
select
  s.challenge_date,
  s.user_id,
  p.handle,
  p.display_name,
  p.avatar_url,
  p.is_guest,
  s.total_score,
  s.time_taken_ms,
  s.grading_status,
  rank() over (
    partition by s.challenge_date
    order by s.total_score desc, s.time_taken_ms asc nulls last, s.submitted_at asc
  )::int as rank
from public.submissions s
join public.profiles p on p.id = s.user_id
where s.submitted_at is not null
  and s.challenge_date < public.today_utc();

-- Live participation counts for any published day (no scores).
create view public.challenge_participation
with (security_invoker = false) as
select
  c.challenge_date,
  count(s.id) filter (where s.submitted_at is not null)::int as submitted_count,
  count(s.id)::int as started_count
from public.challenges c
left join public.submissions s on s.challenge_date = c.challenge_date
where c.status = 'published'
group by c.challenge_date;
