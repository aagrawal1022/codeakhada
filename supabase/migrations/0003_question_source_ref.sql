-- Stable external key so seed imports are idempotent (re-running updates instead of duplicating).
alter table public.questions add column source_ref text unique;
