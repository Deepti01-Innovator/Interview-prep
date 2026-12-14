-- Migration 007: a suggested title, themes and the interview questions each master story answers.
alter table public.stories add column if not exists fit jsonb;

-- Members may rename their own stories; scores, ratings and "final" stay server-only.
create policy "rename own stories" on public.stories for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create or replace function public.guard_story() returns trigger
language plpgsql as $$
begin
  if auth.role() <> 'service_role' and (
    new.body is distinct from old.body or new.score is distinct from old.score or new.ratings is distinct from old.ratings
    or new.is_final is distinct from old.is_final or new.fit is distinct from old.fit or new.user_id is distinct from old.user_id) then
    raise exception 'Only the title can be changed here';
  end if;
  return new;
end $$;
create trigger guard_story before update on public.stories for each row execute function public.guard_story();
