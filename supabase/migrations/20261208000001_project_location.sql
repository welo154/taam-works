-- Place shown beside the tags on the project page (e.g. "Amman, Jordan").
-- Run once in the Supabase SQL Editor. Safe to re-run.
alter table public.projects
  add column if not exists location text not null default '';
