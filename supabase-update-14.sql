-- =========================================================
--  Pohod.bg — добавка №14: информация за хижа „Орлова чука“
--  Източник: tourism-bg.net (преразказано накратко), снимката – от същия сайт с посочен източник.
--  Пусни: SQL Editor → New query → постави → Run
-- =========================================================
update public.huts set
  elevation   = 200,
  about       = 'Двуетажна масивна хижа от 1983 г. (обновена) край село Пепелина, над река Черни Лом, на скален масив до иглолистна гора. Наблизо е пещерата „Орлова чука“, а Ивановските скални църкви са на около 2 ч пеша.',
  sleep       = '27 легла на два етажа: две 4-местни стаи, една 8-местна и една 11-местна таванска стая.',
  amenities   = 'Ток, течаща вода (чешми вътре и навън), баня, външни тоалетни, кухня и столова с камина, хладилник, бар и тераса за около 70 души. До хижата има асфалтов път и два паркинга.',
  host        = 'Община Две могили',
  phones      = array['0886 003 233'],
  source_url  = 'https://www.tourism-bg.net/hiji/zasloni/zaslon_orlova_chuka.html',
  photos      = '[{"url":"https://www.tourism-bg.net/hiji/zasloni/img/orlova_chuka.jpg","credit":"tourism-bg.net"}]'::jsonb
where slug = 'orlova-chuka';

-- проверка
select name, elevation, sleep, host, phones from public.huts where slug = 'orlova-chuka';
