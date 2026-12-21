-- =========================================================
--  Pohod.bg — добавка №13: акцентите стават забележителности
--  Всеки акцент от пътеките (trails.spots) се записва като забележителност
--  (таблица landmarks), вързана към своята пътека, с текста и снимката си.
--  После акцентите в пътеките се изчистват.
--  Пусни веднъж: SQL Editor → New query → постави → Run
--  Безопасно е да се пусне и повторно (не прави дубликати).
--  Нужна е добавка №7 (таблицата landmarks).
-- =========================================================
insert into public.landmarks (kind, name, lng, lat, about, gallery, trail_ids, status)
select
  case
    when s->>'name' ilike '%манастир%' or s->>'name' ilike '%грамовец%' or s->>'name' ilike '%скални църкви%' then 'rock_monastery'
    when s->>'name' ilike '%връх%' or s->>'name' ilike '%харамията%' then 'peak'
    when s->>'name' ilike '%пръскало%' or s->>'name' ilike '%водопад%' then 'waterfall'
    when s->>'name' ilike '%поляна%' then 'meadow'
    when s->>'name' ilike '%панорама%' or s->>'name' ilike '%гледка%' then 'viewpoint'
    when s->>'name' ilike '%дендро%' or s->>'name' ilike '%гора%' then 'forest'
    when s->>'name' ilike '%пещера%' then 'cave'
    when s->>'name' ilike '%крепост%' then 'fortress'
    else 'sight'
  end,
  trim(s->>'name'),
  (s->'at'->>0)::double precision,
  (s->'at'->>1)::double precision,
  coalesce(s->>'text', ''),
  case when coalesce(s->>'photo_url', '') <> '' then
    jsonb_build_array(jsonb_build_object('url', s->>'photo_url', 'caption', '')
      || case when coalesce(s->>'credit', '') <> '' then jsonb_build_object('credit', s->>'credit') else '{}'::jsonb end)
  else '[]'::jsonb end,
  array[t.id],
  'published'
from public.trails t
cross join lateral jsonb_array_elements(coalesce(t.spots, '[]'::jsonb)) as s
where coalesce(trim(s->>'name'), '') <> ''
  and jsonb_typeof(s->'at') = 'array'
  and not exists (
    select 1 from public.landmarks l
    where lower(l.name) = lower(trim(s->>'name')) and t.id = any(l.trail_ids)
  );

-- акцентите вече са забележителности
update public.trails set spots = '[]'::jsonb where spots is not null and spots <> '[]'::jsonb;

-- проверка: колко забележителности има по вид
select kind, count(*) from public.landmarks group by kind order by 2 desc;
