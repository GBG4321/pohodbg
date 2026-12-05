-- =========================================================
--  Pohod.bg — добавка №11: хижи и заслони в базата (таб „Хижи“ в админ панела)
--  Пусни веднъж: SQL Editor → New query → постави → Run
--  Безопасно е да се пусне и повторно.
--  След това: админ панел → таб „Хижи“ → „Импортирай хижите от картата“.
-- =========================================================

create table if not exists public.huts (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9-]{2,80}$'),   -- ключ за оценките (напр. hizha-ray)
  osm_id       text unique,                                               -- напр. node/123 – за повторния импорт
  name         text not null check (char_length(name) between 2 and 120),
  kind         text not null default 'hut' check (kind in ('hut', 'shelter')),   -- хижа | заслон
  lng          double precision not null,
  lat          double precision not null,
  elevation    integer,
  about        text not null default '',
  sleep        text not null default '',
  amenities    text not null default '',
  prices       text not null default '',
  booking      text not null default '',
  host         text not null default '',
  phones       text[] not null default '{}',
  phones_note  text not null default '',
  email        text not null default '',
  source_url   text not null default '',                                  -- напр. страницата на хижата в btsbg.org
  photos       jsonb not null default '[]',                               -- [{url, credit}]
  status       text not null default 'published' check (status in ('draft', 'published')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists huts_status on public.huts (status);

create or replace function public.huts_touch() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists huts_touch on public.huts;
create trigger huts_touch before update on public.huts
  for each row execute function public.huts_touch();

alter table public.huts enable row level security;

drop policy if exists "huts: read" on public.huts;
create policy "huts: read" on public.huts
  for select to anon, authenticated
  using (status = 'published' or public.is_admin());

drop policy if exists "huts: admin insert" on public.huts;
create policy "huts: admin insert" on public.huts
  for insert to authenticated with check (public.is_admin());

drop policy if exists "huts: admin update" on public.huts;
create policy "huts: admin update" on public.huts
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "huts: admin delete" on public.huts;
create policy "huts: admin delete" on public.huts
  for delete to authenticated using (public.is_admin());

grant select on public.huts to anon, authenticated;
grant insert, update, delete on public.huts to authenticated;
