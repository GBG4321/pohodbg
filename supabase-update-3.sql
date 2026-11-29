-- =========================================================
--  Pohod.bg — добавка №3: проходимост + отзиви от посетители
--  Пусни веднъж: SQL Editor → New query → постави → Run
--  Безопасно е да се пусне и повторно.
-- =========================================================

-- 1) Текуща проходимост на пътеката (показва се публично)
alter table public.trails add column if not exists passability    text;
alter table public.trails add column if not exists passability_by text;          -- име от последния одобрен отзив (празно, ако е зададено от админ)
alter table public.trails add column if not exists passability_at timestamptz;   -- дата на последния отзив / промяна

alter table public.trails drop constraint if exists trails_passability_check;
alter table public.trails add constraint trails_passability_check
  check (passability is null or passability in ('Проходима', 'Трудно проходима', 'Непроходима'));

-- 2) Отзиви от посетители (чакат одобрение в админ панела)
create table if not exists public.passability_reports (
  id          uuid primary key default gen_random_uuid(),
  trail_id    uuid not null references public.trails(id) on delete cascade,
  status      text not null check (status in ('Проходима', 'Трудно проходима', 'Непроходима')),
  name        text not null check (char_length(btrim(name)) between 2 and 60),
  state       text not null default 'pending' check (state in ('pending', 'approved', 'rejected')),
  created_at  timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id)
);
create index if not exists passability_reports_pending on public.passability_reports (state, created_at desc);

alter table public.passability_reports enable row level security;

-- Всеки може да изпрати отзив (само като "чакащ" и само за публикувана пътека)
drop policy if exists "reports: anyone insert" on public.passability_reports;
create policy "reports: anyone insert" on public.passability_reports
  for insert to anon, authenticated
  with check (
    state = 'pending' and reviewed_at is null and reviewed_by is null
    and exists (select 1 from public.trails t where t.id = trail_id and t.status = 'published')
  );

-- Само админите виждат, одобряват и трият отзивите
drop policy if exists "reports: admin read" on public.passability_reports;
create policy "reports: admin read" on public.passability_reports
  for select to authenticated using (public.is_admin());

drop policy if exists "reports: admin update" on public.passability_reports;
create policy "reports: admin update" on public.passability_reports
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "reports: admin delete" on public.passability_reports;
create policy "reports: admin delete" on public.passability_reports
  for delete to authenticated using (public.is_admin());

-- посетителите могат да попълнят само тези три полета (датата и статусът на одобрение се слагат автоматично)
revoke all on public.passability_reports from anon, authenticated;
grant insert (trail_id, status, name) on public.passability_reports to anon, authenticated;
grant select, update, delete on public.passability_reports to authenticated;
