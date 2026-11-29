-- =========================================================
--  Еко пътеки — първоначална настройка на базата в Supabase
--  Пусни целия файл веднъж: SQL Editor → New query → Run
-- =========================================================

-- 1) АДМИНИ: кои потребители имат право да редактират
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email   text,
  created_at timestamptz not null default now()
);

-- Проверка "текущият потребител админ ли е?" (ползва се в правилата долу)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- 2) ПЪТЕКИ
create table if not exists public.trails (
  id         uuid primary key default gen_random_uuid(),
  slug       text unique not null,                 -- за линк: /?t=koshov-cherven
  name       text not null,
  region     text not null default 'rusenski-lom',
  km         numeric(6,2),                         -- дължина в км
  hours      text,                                 -- напр. "~2,5 ч"
  level      text check (level in ('Лесна','Средна','Трудна')),
  about      text,                                 -- "За маршрута"
  terrain    text,                                 -- "Терен"
  see        text,                                 -- "Какво ще видиш"
  facts      text[] not null default '{}',         -- "Интересни факти"
  geometry   jsonb not null,                       -- GeoJSON LineString
  spots      jsonb not null default '[]',          -- [{name,text,photo_url,at:[lng,lat],side}]
  pois       jsonb not null default '[]',          -- [{type:'bridge'|'shelter'|'fountain', at:[lng,lat]}]
  color      text not null default '#2F6B4F',      -- цвят на линията
  city       text,                                 -- най-близък град (за SEO: "край Русе")
  access     text,                                 -- "Как да стигнеш"
  status     text not null default 'draft' check (status in ('draft','published')),
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

drop trigger if exists trails_touch on public.trails;
create trigger trails_touch before update on public.trails
for each row execute function public.touch_updated_at();

-- 3) ПРАВИЛА ЗА ДОСТЪП (Row Level Security)
alter table public.admins enable row level security;
alter table public.trails enable row level security;

-- Всеки вижда публикуваните пътеки; админите виждат и черновите
drop policy if exists "trails: read" on public.trails;
create policy "trails: read" on public.trails
  for select to anon, authenticated
  using (status = 'published' or public.is_admin());

-- Само админи добавят, редактират и трият
drop policy if exists "trails: admin insert" on public.trails;
create policy "trails: admin insert" on public.trails
  for insert to authenticated with check (public.is_admin());

drop policy if exists "trails: admin update" on public.trails;
create policy "trails: admin update" on public.trails
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "trails: admin delete" on public.trails;
create policy "trails: admin delete" on public.trails
  for delete to authenticated using (public.is_admin());

-- Админът може да види само собствения си ред (за да знае сайтът, че е админ)
drop policy if exists "admins: read own" on public.admins;
create policy "admins: read own" on public.admins
  for select to authenticated using (user_id = auth.uid());

grant select on public.trails to anon, authenticated;
grant insert, update, delete on public.trails to authenticated;
grant select on public.admins to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- 4) СНИМКИ: публична папка, качват само админи
insert into storage.buckets (id, name, public)
values ('trail-photos', 'trail-photos', true)
on conflict (id) do nothing;

drop policy if exists "photos: admin insert" on storage.objects;
create policy "photos: admin insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'trail-photos' and public.is_admin());

drop policy if exists "photos: admin update" on storage.objects;
create policy "photos: admin update" on storage.objects
  for update to authenticated
  using (bucket_id = 'trail-photos' and public.is_admin());

drop policy if exists "photos: admin delete" on storage.objects;
create policy "photos: admin delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'trail-photos' and public.is_admin());

-- 5) ПЪРВАТА ПЪТЕКА: Кошов – Червен (линията е приблизителна, ще се пречертае в админ панела)
insert into public.trails (slug, name, km, hours, level, about, terrain, see, facts, geometry, spots, status)
values (
  'koshov-cherven',
  'Кошов – Червен',
  8, '~2,5 ч', 'Средна',
  'Маркирана пътека, която тръгва от село Кошов и върви срещу течението на Черни Лом до Средновековния град Червен. Минава през каньон, изсечен във варовикови скали, където реката прави поредица от остри меандри. По пътя има скални манастири високо в скалите, студен извор и единствената запазена воденица в района.',
  'Предимно черен път и пътека покрай реката, без големи изкачвания. Има мостове над Черни Лом, включително масивен мост преди разклона за крепостта. На места пътеката може да е обрасла, затова са добри затворени обувки и дълъг панталон. Последният участък се изкачва към скалното плато на крепостта.',
  'Скалните манастири „Кошута“, „Малък Рай“ и „Голям Рай“, изворът „Чочана“, старата воденица, от която започват кану спускания по реката, и накрая крепостта Червен с гледка към каньона.',
  array[
    'Според местно предание старото име на Кошов е Бодурци, а селото е било на другия бряг на реката.',
    'Името на манастира „Кошута“ се свързва с произхода на името на село Кошов.',
    'Над рибарника край Кошов има пункт за наблюдение на птици.',
    'Червен е бил седалище на митрополия от 1235 г. и е превзет от османците през 1388 г.'
  ],
  '{"type":"LineString","coordinates":[[25.9945,43.6585],[25.999,43.6555],[26.004,43.6525],[26.0025,43.6475],[26.008,43.644],[26.013,43.641],[26.0105,43.636],[26.016,43.633],[26.021,43.63],[26.018,43.6262],[26.0216,43.6229]]}'::jsonb,
  '[
    {"name":"Скален манастир „Кошута“","text":"Средновековен манастир, изсечен високо в скалите.","photo_url":null,"at":[26.004,43.6525],"side":"r"},
    {"name":"Извор „Чочана“","text":"Ледено студен извор до старата воденица.","photo_url":null,"at":[26.0118,43.6385],"side":"l"},
    {"name":"Средновековен град Червен","text":"Крепост от Второто българско царство над каньона.","photo_url":null,"at":[26.0216,43.6229],"side":"r"}
  ]'::jsonb,
  'published'
)
on conflict (slug) do nothing;

-- 6) ДОБАВЯНЕ НА АДМИНИ
-- Първо създай потребителите от Authentication → Users → Add user → Create new user
-- (с имейл + парола, отметка "Auto Confirm User"). После смени имейлите долу и пусни само този ред:
--
-- insert into public.admins (user_id, email)
-- select id, email from auth.users where email in ('admin1@example.com', 'admin2@example.com')
-- on conflict (user_id) do nothing;
