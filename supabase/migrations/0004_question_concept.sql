-- Practice links between questions and the Learn section (issue #31).
-- Slugs refer to content/concepts/<concept_slug>/doubts/<doubt_slug>.mdx in the repo;
-- the admin action and the seed script validate them against the content graph.
alter table public.questions
  add column concept_slug text
    check (concept_slug is null or concept_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  add column doubt_slug text
    check (doubt_slug is null or doubt_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  add constraint questions_doubt_needs_concept
    check (doubt_slug is null or concept_slug is not null);

create index questions_concept_idx on public.questions (concept_slug, doubt_slug)
  where concept_slug is not null;

comment on column public.questions.concept_slug is 'Concept this question practises; see content/concepts.';
comment on column public.questions.doubt_slug is 'Doubt within concept_slug this question practises.';
