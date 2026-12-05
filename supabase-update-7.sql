-- =========================================================
--  Pohod.bg — добавка №7: забележителности (върхове, крепости…)
--  Пусни веднъж: SQL Editor → New query → постави → Run
--  Безопасно е да се пусне и повторно.
-- =========================================================
create table if not exists public.landmarks (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null default 'peak',              -- peak | fortress | cave | waterfall (ще добавяме още)
  name       text not null,
  lng        double precision not null,
  lat        double precision not null,
  elevation  integer,                                   -- надморска височина (за върхове)
  about      text not null default '',
  gallery    jsonb not null default '[]',               -- [{url, caption}]
  trail_ids  uuid[] not null default '{}',              -- свързани пътеки
  status     text not null default 'published' check (status in ('draft','published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists landmarks_touch on public.landmarks;
create trigger landmarks_touch before update on public.landmarks
for each row execute function public.touch_updated_at();

alter table public.landmarks enable row level security;

drop policy if exists "landmarks: read" on public.landmarks;
create policy "landmarks: read" on public.landmarks
  for select to anon, authenticated
  using (status = 'published' or public.is_admin());

drop policy if exists "landmarks: admin insert" on public.landmarks;
create policy "landmarks: admin insert" on public.landmarks
  for insert to authenticated with check (public.is_admin());

drop policy if exists "landmarks: admin update" on public.landmarks;
create policy "landmarks: admin update" on public.landmarks
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "landmarks: admin delete" on public.landmarks;
create policy "landmarks: admin delete" on public.landmarks
  for delete to authenticated using (public.is_admin());

grant select on public.landmarks to anon, authenticated;
grant insert, update, delete on public.landmarks to authenticated;
