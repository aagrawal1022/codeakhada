-- Row Level Security and grants.
-- The app's own server code talks to Postgres either with the user's JWT (RLS applies)
-- or with the service role (bypasses RLS) after re-checking the session in a Server Action.
-- These policies are defence in depth: even a client that bypassed Next.js could not read
-- answers, other users' attempts, or scores for a day that is still open.

alter table public.profiles enable row level security;
alter table public.questions enable row level security;
alter table public.question_answers enable row level security;
alter table public.challenges enable row level security;
alter table public.challenge_questions enable row level security;
alter table public.submissions enable row level security;
alter table public.submission_answers enable row level security;

-- Start from zero for the API roles, then grant exactly what is needed.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated;

grant execute on function public.today_utc() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- profiles: public handles, users edit only their own cosmetic columns.
-- ---------------------------------------------------------------------------
grant select on public.profiles to anon, authenticated;
grant update (handle, display_name, avatar_url) on public.profiles to authenticated;

create policy "profiles are public"
  on public.profiles for select
  using (true);

create policy "users update own profile"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- ---------------------------------------------------------------------------
-- challenges and their questions: visible once published and not in the future.
-- ---------------------------------------------------------------------------
grant select on public.challenges to anon, authenticated;
grant select on public.challenge_questions to anon, authenticated;
grant select on public.questions to anon, authenticated;

create policy "published challenges up to today are visible"
  on public.challenges for select
  using (status = 'published' and challenge_date <= public.today_utc());

create policy "questions of visible challenges"
  on public.challenge_questions for select
  using (
    exists (
      select 1 from public.challenges c
      where c.challenge_date = challenge_questions.challenge_date
        and c.status = 'published'
        and c.challenge_date <= public.today_utc()
    )
  );

create policy "question bodies of visible challenges"
  on public.questions for select
  using (
    exists (
      select 1
      from public.challenge_questions cq
      join public.challenges c on c.challenge_date = cq.challenge_date
      where cq.question_id = questions.id
        and c.status = 'published'
        and c.challenge_date <= public.today_utc()
    )
  );

-- ---------------------------------------------------------------------------
-- question_answers: no client access at all. Service role only.
-- (RLS is enabled with no policies, and no grants exist for anon/authenticated.)
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- submissions: users see their own attempt metadata, never score columns.
-- Scores are reachable only through my_results (closed days) and leaderboard_daily.
-- Writes happen through the service role in Server Actions.
-- ---------------------------------------------------------------------------
grant select (id, user_id, challenge_date, started_at, submitted_at, time_taken_ms, grading_status)
  on public.submissions to authenticated;

create policy "users read own submissions"
  on public.submissions for select
  to authenticated
  using (user_id = auth.uid());

grant select (submission_id, question_id, answer, updated_at)
  on public.submission_answers to authenticated;

create policy "users read own answers"
  on public.submission_answers for select
  to authenticated
  using (
    exists (
      select 1 from public.submissions s
      where s.id = submission_answers.submission_id
        and s.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- Results view: own graded answers for closed days, joined with the answer key.
-- Definer view so it can read question_answers; the WHERE clause is the gate.
-- ---------------------------------------------------------------------------
create view public.my_results
with (security_invoker = false) as
select
  s.challenge_date,
  s.user_id,
  s.auto_score,
  s.ai_score,
  s.total_score,
  s.time_taken_ms,
  s.grading_status,
  cq.position,
  cq.points,
  q.id as question_id,
  q.type,
  q.topic,
  q.prompt,
  q.code,
  q.language,
  q.options,
  qa.correct_option,
  qa.accepted_outputs,
  qa.model_answer,
  qa.explanation,
  sa.answer as your_answer,
  sa.score as your_score,
  sa.ai_feedback
from public.submissions s
join public.challenge_questions cq on cq.challenge_date = s.challenge_date
join public.questions q on q.id = cq.question_id
left join public.question_answers qa on qa.question_id = q.id
left join public.submission_answers sa on sa.submission_id = s.id and sa.question_id = q.id
where s.user_id = auth.uid()
  and s.submitted_at is not null
  and s.challenge_date < public.today_utc();

grant select on public.my_results to authenticated;
grant select on public.leaderboard_daily to anon, authenticated;
grant select on public.challenge_participation to anon, authenticated;
