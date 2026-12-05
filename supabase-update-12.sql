-- =========================================================
--  Pohod.bg — добавка №12: вид на пътеката – „Екопътека“ или „Маршрут“
--  Пусни веднъж: SQL Editor → New query → постави → Run
--  Безопасно е да се пусне и повторно.
--
--  Екопътека = обозначен образователен (интерпретативен) маршрут с информационни табели,
--  изграден от парк/община. Всичко останало (хижа–хижа, изкачване на връх, преходи) е „Маршрут“.
-- =========================================================

alter table public.trails add column if not exists trail_type text;
alter table public.trails drop constraint if exists trails_trail_type_check;
alter table public.trails add constraint trails_trail_type_check
  check (trail_type is null or trail_type in ('ekopateka', 'marshrut'));

-- проверени екопътеки (по официалните описания на НП „Рила“ и ПП „Русенски Лом“)
update public.trails set trail_type = 'ekopateka' where slug in (
  'h-skakavitsa-vodopad-skakavitsa',          -- Еко/ботанически маршрут х. Скакавица – Скакавишки водопад (НП „Рила“)
  'koshov-ivanovski-skalni-tsarkvi',          -- екопътека „Грамовец“: Кошов – Смесиците – Ивановски скални църкви (ПП „Русенски Лом“)
  'koshov-r-beli-lom',                        -- началото на „Грамовец“ от Кошов към Смесиците/р. Бели Лом
  'koshov-cherven',                           -- еко маршрут Кошов – Червен (ПП „Русенски Лом“)
  'koshov-cherven-1o1s',                      -- втори вариант Кошов – Червен
  'nisovo-golyam-nisovski-skalen-manastir'    -- маршрут от Нисово с „Дендропътеката“ и информационни табели (ПП „Русенски Лом“)
);

-- всички останали – маршрути
update public.trails set trail_type = 'marshrut' where trail_type is null or slug not in (
  'h-skakavitsa-vodopad-skakavitsa', 'koshov-ivanovski-skalni-tsarkvi', 'koshov-r-beli-lom',
  'koshov-cherven', 'koshov-cherven-1o1s', 'nisovo-golyam-nisovski-skalen-manastir'
);

-- новите пътеки по подразбиране са „Маршрут“ (в админ панела се сменя от таб „3. Информация“)
alter table public.trails alter column trail_type set default 'marshrut';
