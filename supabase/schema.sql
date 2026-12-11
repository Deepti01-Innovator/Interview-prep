-- Offerpath database schema. Run once in Supabase: SQL Editor > New query > paste > Run.
-- Row Level Security enforces the rules in the database itself:
--   * members see only ACTIVE, PAYING members of their OWN function group
--   * a member's function group can't be changed by the member once set
--   * subscriptions and story scores are written only by the server (service role)

create extension if not exists "pgcrypto";

-- ---------- Function groups ----------
create type function_group as enum (
  'Finance','Tech / Engineering','Operations','Product','Data & Analytics',
  'Marketing','Sales','People / HR','Legal'
);

-- ---------- Profiles ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  function_group function_group,
  title text default '',
  company text default '',
  years int default 0 check (years between 0 and 60),
  refer_companies text[] not null default '{}',
  linkedin text default '' check (linkedin = '' or linkedin like 'https://%'),
  contact_email text default '',
  bio text default '' check (char_length(bio) <= 400),
  open_to_refer boolean not null default true,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- New sign-ups get a profile row automatically
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Subscriptions (written by the Stripe webhook only) ----------
create table public.subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  status text not null default 'inactive',
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

-- ---------- Helper functions (security definer so policies can use them) ----------
create function public.is_active(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from subscriptions s
    where s.user_id = uid and s.status in ('active','trialing')
      and (s.current_period_end is null or s.current_period_end > now())
  ) or exists (select 1 from profiles p where p.id = uid and p.is_admin);
$$;

create function public.my_group() returns function_group
language sql stable security definer set search_path = public as $$
  select function_group from profiles where id = auth.uid();
$$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from profiles where id = auth.uid()), false);
$$;

-- Members can't change their group once set, or make themselves admin
create function public.guard_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() or auth.role() = 'service_role' then return new; end if;
  if old.function_group is not null and new.function_group is distinct from old.function_group then
    raise exception 'Your function group is locked. Contact support to change it.';
  end if;
  if new.is_admin is distinct from old.is_admin then
    raise exception 'Not allowed';
  end if;
  return new;
end $$;
create trigger guard_profile before update on public.profiles
  for each row execute function public.guard_profile();

alter table public.profiles enable row level security;
alter table public.subscriptions enable row level security;

create policy "read own profile" on public.profiles for select
  using (id = auth.uid());
create policy "read same-group active members" on public.profiles for select
  using (
    public.is_active(auth.uid())
    and function_group is not null
    and function_group = public.my_group()
    and public.is_active(id)
  );
create policy "admin reads all profiles" on public.profiles for select
  using (public.is_admin());
create policy "update own profile" on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());

create policy "read own subscription" on public.subscriptions for select
  using (user_id = auth.uid() or public.is_admin());
-- no insert/update policies: only the service role (Stripe webhook) writes

-- ---------- Personal data: jobs, plans, practice, stories ----------
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null, company text not null, location text default '',
  status text not null default 'Interested'
    check (status in ('Interested','Applied','Interviewing','Offer','Rejected')),
  applied_on date not null default current_date,
  notes text default '',
  created_at timestamptz not null default now()
);

create table public.prep_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid references public.jobs(id) on delete set null,
  question text not null,
  round text not null default 'Round 1',
  score int not null check (score between 0 and 100),
  feedback jsonb,
  metrics jsonb,
  starred boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Untitled story',
  body text not null,
  score int not null,
  ratings jsonb not null,
  summary text default '',
  is_final boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.jobs enable row level security;
alter table public.prep_plans enable row level security;
alter table public.practice_sessions enable row level security;
alter table public.stories enable row level security;

create policy "own jobs" on public.jobs for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own plans" on public.prep_plans for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Practice and stories: users read, star and delete their own; scores are inserted by the server
create policy "read own practice" on public.practice_sessions for select using (user_id = auth.uid());
create policy "delete own practice" on public.practice_sessions for delete using (user_id = auth.uid());
create policy "star own practice" on public.practice_sessions for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create function public.guard_practice() returns trigger
language plpgsql as $$
begin
  if auth.role() <> 'service_role' and (new.score <> old.score or new.feedback is distinct from old.feedback) then
    raise exception 'Scores can only be set by the server';
  end if;
  return new;
end $$;
create trigger guard_practice before update on public.practice_sessions
  for each row execute function public.guard_practice();

create policy "read own stories" on public.stories for select using (user_id = auth.uid());
create policy "delete own stories" on public.stories for delete using (user_id = auth.uid());

-- ---------- Referral requests ----------
create table public.referral_requests (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  to_user uuid not null references auth.users(id) on delete cascade,
  company text not null,
  role_title text not null,
  message text not null check (char_length(message) <= 2000),
  status text not null default 'pending' check (status in ('pending','accepted','declined','referred')),
  created_at timestamptz not null default now()
);
alter table public.referral_requests enable row level security;

create policy "see my requests" on public.referral_requests for select
  using (from_user = auth.uid() or to_user = auth.uid());
create policy "send to same-group active member" on public.referral_requests for insert
  with check (
    from_user = auth.uid() and to_user <> auth.uid()
    and public.is_active(auth.uid()) and public.is_active(to_user)
    and (select function_group from public.profiles where id = to_user) = public.my_group()
  );
create policy "recipient updates status" on public.referral_requests for update
  using (to_user = auth.uid()) with check (to_user = auth.uid());

-- ---------- Recording storage ----------
insert into storage.buckets (id, name, public) values ('recordings', 'recordings', false)
  on conflict (id) do nothing;
create policy "upload own recordings" on storage.objects for insert
  with check (bucket_id = 'recordings' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "read own recordings" on storage.objects for select
  using (bucket_id = 'recordings' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own recordings" on storage.objects for delete
  using (bucket_id = 'recordings' and (storage.foldername(name))[1] = auth.uid()::text);

create index on public.jobs (user_id, applied_on desc);
create index on public.practice_sessions (user_id, created_at desc);
create index on public.profiles (function_group);
