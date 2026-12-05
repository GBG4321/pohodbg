-- =========================================================
--  Pohod.bg — добавка №10: оценки за хижите (звезди 1–5 + мнение и снимка)
--  Пусни веднъж (след supabase-update-4.sql): SQL Editor → New query → постави → Run
--  Безопасно е да се пусне и повторно.
-- =========================================================

create table if not exists public.hut_reviews (
  id          uuid primary key default gen_random_uuid(),
  hut_key     text not null check (hut_key ~ '^[a-z0-9-]{2,80}$'),     -- напр. hizha-ray (от линка към БТС)
  hut_name    text not null check (char_length(hut_name) between 2 and 120),
  rating      smallint not null check (rating between 1 and 5),
  name        text not null check (char_length(btrim(name)) between 2 and 60),
  comment     text check (comment is null or char_length(comment) <= 500),
  photo_path  text check (photo_path is null or photo_path like 'pending/%'),   -- в затворената папка report-photos, докато чака
  photo_url   text,                                                          -- публичен линк след одобрение
  state       text not null default 'pending' check (state in ('pending', 'approved', 'rejected')),
  created_at  timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id)
);
create index if not exists hut_reviews_hut on public.hut_reviews (hut_key, state, created_at desc);
create index if not exists hut_reviews_pending on public.hut_reviews (state, created_at desc);

alter table public.hut_reviews enable row level security;

-- Всеки може да изпрати оценка (само като "чакаща")
drop policy if exists "hut reviews: anyone insert" on public.hut_reviews;
create policy "hut reviews: anyone insert" on public.hut_reviews
  for insert to anon, authenticated
  with check (state = 'pending' and reviewed_at is null and reviewed_by is null and photo_url is null);

-- Одобрените оценки се виждат публично
drop policy if exists "hut reviews: public read approved" on public.hut_reviews;
create policy "hut reviews: public read approved" on public.hut_reviews
  for select to anon, authenticated using (state = 'approved');

-- Админите виждат всички, одобряват и трият
drop policy if exists "hut reviews: admin read" on public.hut_reviews;
create policy "hut reviews: admin read" on public.hut_reviews
  for select to authenticated using (public.is_admin());

drop policy if exists "hut reviews: admin update" on public.hut_reviews;
create policy "hut reviews: admin update" on public.hut_reviews
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "hut reviews: admin delete" on public.hut_reviews;
create policy "hut reviews: admin delete" on public.hut_reviews
  for delete to authenticated using (public.is_admin());

-- посетителите попълват само тези полета и виждат само публичните колони
revoke all on public.hut_reviews from anon, authenticated;
grant insert (hut_key, hut_name, rating, name, comment, photo_path) on public.hut_reviews to anon, authenticated;
grant select (id, hut_key, rating, name, comment, photo_url, created_at) on public.hut_reviews to anon;
grant select, update, delete on public.hut_reviews to authenticated;

-- снимките: ползва се същата затворена папка report-photos (pending/) като при отзивите за пътеките,
-- а след одобрение админ панелът ги копира в публичната trail-photos (huts/...) – нищо ново за настройване
