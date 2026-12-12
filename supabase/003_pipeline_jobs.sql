-- Migration 003: pipeline by round, job fit and application packs, job alerts and the job feed,
-- mock-interview recordings. Run after 002 (SQL Editor > New query > Run).

-- ---------- Jobs: stage, posting link, description, fit and generated documents ----------
alter table public.jobs add column if not exists stage text;
alter table public.jobs add column if not exists url text default '' check (url = '' or url like 'https://%');
alter table public.jobs add column if not exists jd text default '';
alter table public.jobs add column if not exists fit jsonb;
alter table public.jobs add column if not exists cover_letter text;
alter table public.jobs add column if not exists app_pack jsonb;

-- ---------- Interview rounds, with notes and AI debriefs ----------
create table if not exists public.interview_rounds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  stage text not null check (stage in ('Recruiter','HM 1','HM 2','HM 3','Panel','Case / exercise')),
  round_date date not null default current_date,
  outcome text not null default 'Scheduled' check (outcome in ('Scheduled','Waiting','Passed','Failed')),
  interviewer text not null default '',
  notes text not null default '',
  debrief jsonb,
  created_at timestamptz not null default now()
);
create index if not exists interview_rounds_job on public.interview_rounds (job_id, round_date);
alter table public.interview_rounds enable row level security;
create policy "own rounds" on public.interview_rounds for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Mock interviews and exercises can keep a video recording and the exercise code
alter table public.practice_sessions add column if not exists recording_path text;
alter table public.practice_sessions add column if not exists kind text not null default 'answer'; -- answer | recording | mock | exercise

-- ---------- Job alerts ----------
create table if not exists public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  keywords text not null,
  location text not null default '',
  posted_within_minutes int not null default 10,
  companies text[] not null default '{}',
  email_alerts boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.saved_searches enable row level security;
create policy "own searches" on public.saved_searches for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Where each company posts jobs (Greenhouse, Lever or Ashby board token). Filled automatically or by an admin.
create table if not exists public.company_boards (
  company_key text primary key,
  company text not null,
  ats text check (ats in ('greenhouse','lever','ashby','none')),
  token text,
  checked_at timestamptz not null default now()
);
alter table public.company_boards enable row level security;

-- Every posting the feed has seen; first_seen is when we found it
create table if not exists public.job_postings (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  company text not null,
  title text not null,
  location text not null default '',
  url text not null unique check (url like 'https://%'),
  posted_at timestamptz,
  first_seen timestamptz not null default now()
);
create index if not exists job_postings_seen on public.job_postings (first_seen desc);
alter table public.job_postings enable row level security;
create policy "members read postings" on public.job_postings for select using (public.is_active(auth.uid()));

create table if not exists public.job_matches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  search_id uuid references public.saved_searches(id) on delete cascade,
  posting_id uuid not null references public.job_postings(id) on delete cascade,
  notified boolean not null default false,
  dismissed boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, posting_id)
);
alter table public.job_matches enable row level security;
create policy "read own matches" on public.job_matches for select using (user_id = auth.uid());
create policy "dismiss own matches" on public.job_matches for update using (user_id = auth.uid()) with check (user_id = auth.uid());
