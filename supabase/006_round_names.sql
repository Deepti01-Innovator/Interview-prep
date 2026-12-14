-- Migration 006: name each interview round the company's way (for example "Loop 2" or "Bar Raiser").
alter table public.interview_rounds add column if not exists name text not null default '';
