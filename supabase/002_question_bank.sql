-- Migration 002: a growing question bank by company, fed by web research and real interviews,
-- plus anonymized real-answer examples. Run after schema.sql (SQL Editor > New query > Run).

-- Keep each member's own transcripts so their resume and stories can draw on what they really said
alter table public.practice_sessions add column if not exists transcript text;
alter table public.practice_sessions add column if not exists company text;

-- ---------- Company question bank ----------
create table if not exists public.company_questions (
  id uuid primary key default gen_random_uuid(),
  company text not null,
  company_key text not null,               -- normalized company name
  role text not null default '',
  level text not null default '',          -- 'role' or 'one level up'
  function_group function_group,
  question text not null,
  question_key text not null,              -- normalized question text, for de-duplication
  category text not null default 'Behavioral',
  source text not null check (source in ('web','interview','ai')),
  source_url text not null default '' check (source_url = '' or source_url like 'https://%'),
  times_seen int not null default 1,       -- how often it was found or heard in real interviews
  interview_count int not null default 0,  -- how many uploaded real interviews included it
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  unique (company_key, question_key)
);
create index if not exists company_questions_company on public.company_questions (company_key, times_seen desc);
alter table public.company_questions enable row level security;

-- Every paying member can read the whole company bank; only the server writes to it
create policy "members read company questions" on public.company_questions for select
  using (public.is_active(auth.uid()));

-- Adds a question, or counts it again if it's already in that company's bank
create or replace function public.upsert_company_question(
  p_company text, p_company_key text, p_role text, p_level text, p_group function_group,
  p_question text, p_question_key text, p_category text, p_source text, p_source_url text
) returns void language plpgsql security definer set search_path = public as $$
begin
  insert into company_questions (company, company_key, role, level, function_group, question, question_key, category, source, source_url, interview_count)
  values (p_company, p_company_key, p_role, p_level, p_group, p_question, p_question_key, p_category, p_source, coalesce(p_source_url, ''),
          case when p_source = 'interview' then 1 else 0 end)
  on conflict (company_key, question_key) do update set
    times_seen = company_questions.times_seen + 1,
    interview_count = company_questions.interview_count + case when excluded.source = 'interview' then 1 else 0 end,
    source = case when excluded.source = 'interview' then 'interview' else company_questions.source end,
    source_url = case when company_questions.source_url = '' then excluded.source_url else company_questions.source_url end,
    last_seen = now();
end $$;
revoke execute on function public.upsert_company_question from public, anon, authenticated;

-- When each company + role was last researched on the web (server only)
create table if not exists public.research_runs (
  company_key text not null,
  role_key text not null,
  ran_at timestamptz not null default now(),
  found int not null default 0,
  primary key (company_key, role_key)
);
alter table public.research_runs enable row level security;

-- ---------- Anonymized real-answer examples (opt-in) ----------
create table if not exists public.answer_examples (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  company text not null default '',
  role text not null default '',
  function_group function_group,
  question text not null,
  answer text not null check (char_length(answer) <= 2500),
  score int not null check (score between 0 and 100),
  created_at timestamptz not null default now()
);
alter table public.answer_examples enable row level security;
create policy "members read examples in their group" on public.answer_examples for select
  using (public.is_active(auth.uid()) and function_group = public.my_group());
create policy "authors delete their examples" on public.answer_examples for delete
  using (user_id = auth.uid());
-- Hide who wrote each example: members can read every column except user_id
revoke select on public.answer_examples from anon, authenticated;
grant select (id, company, role, function_group, question, answer, score, created_at) on public.answer_examples to authenticated;
grant delete on public.answer_examples to authenticated;
