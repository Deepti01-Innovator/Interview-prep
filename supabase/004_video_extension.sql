-- Migration 004: realistic video interviews, browser-extension autofill, application profile.
-- Run after 003 (SQL Editor > New query > Run).

-- ---------- Application profile (used by the extension to fill forms) ----------
alter table public.profiles add column if not exists phone text default '';
alter table public.profiles add column if not exists location text default '';
alter table public.profiles add column if not exists website text default '' check (website = '' or website like 'https://%');
alter table public.profiles add column if not exists work_authorization text default '';
alter table public.profiles add column if not exists needs_sponsorship boolean;
alter table public.profiles add column if not exists salary_expectation text default '';
alter table public.profiles add column if not exists resume_path text;

-- Private resume files, one folder per member
insert into storage.buckets (id, name, public) values ('resumes', 'resumes', false) on conflict (id) do nothing;
create policy "upload own resume" on storage.objects for insert with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "read own resume" on storage.objects for select using (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "replace own resume" on storage.objects for update using (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own resume" on storage.objects for delete using (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- Browser extension tokens (only a hash is stored) ----------
create table if not exists public.extension_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token_hash text not null unique,
  label text not null default 'Chrome extension',
  created_at timestamptz not null default now(),
  last_used timestamptz
);
alter table public.extension_tokens enable row level security;
create policy "see own tokens" on public.extension_tokens for select using (user_id = auth.uid());
create policy "revoke own tokens" on public.extension_tokens for delete using (user_id = auth.uid());

-- ---------- Realistic video interviews (video-avatar service) ----------
create table if not exists public.video_interviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid references public.jobs(id) on delete set null,
  conversation_id text not null unique,
  conversation_url text not null,
  interview_type text not null,
  company text not null default '',
  role text not null default '',
  status text not null default 'active' check (status in ('active','ended','scored','failed')),
  session_id uuid references public.practice_sessions(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.video_interviews enable row level security;
create policy "see own video interviews" on public.video_interviews for select using (user_id = auth.uid());
