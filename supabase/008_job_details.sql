-- Migration 008: full job details read from a pasted job link.
alter table public.jobs add column if not exists salary text default '';
alter table public.jobs add column if not exists employment_type text default '';
alter table public.jobs add column if not exists seniority text default '';
alter table public.jobs add column if not exists skills text[] default '{}';
alter table public.jobs add column if not exists posted_on date;
alter table public.jobs add column if not exists apply_url text default '' check (apply_url = '' or apply_url like 'https://%');
