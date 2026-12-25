-- =========================================================
--  Pohod.bg — добавка №17: информация и снимки за „Ивановски скални църкви“
--  Текст: преразказано накратко по Уикипедия, UNESCO и Русенския университет.
--  Снимки: Wikimedia Commons, със свободни лицензи; авторът и лицензът са в кредита.
--  Пусни: SQL Editor → New query → постави → Run
-- =========================================================
update public.landmarks set
  about = 'Скалният манастир „Св. Архангел Михаил“ край село Иваново, на около 20 км южно от Русе, е изсечен в отвесните варовикови скали над Русенски Лом – на около 30 м над реката. ' ||
          'Основан е през XIII век от монаха Йоаким, по-късно първи търновски патриарх, а монаси живеят тук до XVII век. Сред дарителите му са царете Иван Асен II и Иван Александър – портретите им са запазени и до днес. ' ||
          'Комплексът обединява десетки църкви, параклиси и килии. Най-известна е църквата „Св. Богородица“ със стенописи от XIV век – сред най-ценните образци на Търновската живописна школа. ' ||
          'От 1979 г. църквите са в списъка на световното наследство на ЮНЕСКО. До тях води асфалтов път с паркинг под скалите, а нагоре се изкачва по стъпала. Посещението е платено и сезонно.',
  gallery = '[
    {"url":"https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/Ivanovo_rocks.jpg/1920px-Ivanovo_rocks.jpg","caption":"Скалите над Русенски Лом","credit":"Nikolov2010 / Wikimedia Commons, обществено достояние"},
    {"url":"https://upload.wikimedia.org/wikipedia/commons/thumb/e/ed/Ivanovo_Rock-hewn_Churches_-_Balcony_of_the_Church.jpg/1920px-Ivanovo_Rock-hewn_Churches_-_Balcony_of_the_Church.jpg","caption":"Терасата пред църквата „Св. Богородица“","credit":"Alexander.D.Hristov / Wikimedia Commons, CC BY-SA 4.0"},
    {"url":"https://upload.wikimedia.org/wikipedia/commons/thumb/f/f5/Ivanovo_Judas_returns_the_money.jpg/1920px-Ivanovo_Judas_returns_the_money.jpg","caption":"Стенопис „Юда връща сребърниците“ (XIV век)","credit":"Ymblanter / Wikimedia Commons, CC BY-SA 4.0"},
    {"url":"https://upload.wikimedia.org/wikipedia/commons/thumb/8/8d/Ivanovski_skalni_tsarkvi_20110714-18.JPG/1920px-Ivanovski_skalni_tsarkvi_20110714-18.JPG","caption":"Стенописите в църквата","credit":"Hans A. Rosbach / Wikimedia Commons, CC BY-SA 3.0"}
  ]'::jsonb
where id = 'ba7d8ef5-fc18-4ff5-a36c-7d27e4812dd5';

-- проверка
select name, left(about, 70), jsonb_array_length(gallery) from public.landmarks where id = 'ba7d8ef5-fc18-4ff5-a36c-7d27e4812dd5';
