-- =========================================================
--  Pohod.bg — добавка №18: информация и снимки за маршрут „п. Обретенка – Ивановски скални църкви“
--  Текст: накратко по ПП „Русенски Лом“ и visitruse.bg. Снимки: Wikimedia Commons (автор и лиценз в кредита).
--  Пусни: SQL Editor → New query → постави → Run
-- =========================================================
update public.trails set
  about   = 'Екопътека в ПП „Русенски Лом“ от местността Обретенка до Ивановските скални църкви, по долината на реката. Част е от по-дългия маршрут на парка към Нисовските манастири.',
  terrain = 'Почти равна пътека покрай реката, през крайречна гора и поляни. Минава се по дървени мостчета.',
  see     = 'Смесите – мястото, където Бели и Черни Лом се сливат и дават началото на Русенски Лом; местността Писмата със скални килии и църкви; накрая – Ивановските скални църкви (ЮНЕСКО).',
  sources = 'https://rusenski-lom.bg/article/1058' || chr(10) || 'https://visitruse.bg/article/1081',
  gallery = '[
  {
    "url": "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b8/%D0%93%D0%BB%D0%B5%D0%B4%D0%BA%D0%B0_%D0%BE%D1%82_%D0%98%D0%B2%D0%B0%D0%BD%D0%BE%D0%B2%D1%81%D0%BA%D0%B8_%D1%81%D0%BA%D0%B0%D0%BB%D0%BD%D0%B8_%D0%BC%D0%B0%D0%BD%D0%B0%D1%81%D1%82%D0%B8%D1%80%D0%B8.JPG/1920px-%D0%93%D0%BB%D0%B5%D0%B4%D0%BA%D0%B0_%D0%BE%D1%82_%D0%98%D0%B2%D0%B0%D0%BD%D0%BE%D0%B2%D1%81%D0%BA%D0%B8_%D1%81%D0%BA%D0%B0%D0%BB%D0%BD%D0%B8_%D0%BC%D0%B0%D0%BD%D0%B0%D1%81%D1%82%D0%B8%D1%80%D0%B8.JPG",
    "caption": "Гледка от Ивановските скални манастири към долината",
    "credit": "Iliana Teneva / Wikimedia Commons, CC BY-SA 4.0"
  },
  {
    "url": "https://upload.wikimedia.org/wikipedia/commons/thumb/e/ee/%D0%9A%D0%B0%D0%BD%D1%8C%D0%BE%D0%BD%D0%B0_%D0%BD%D0%B0_%D0%A0%D1%83%D1%81%D0%B5%D0%BD%D1%81%D0%BA%D0%B8_%D0%9B%D0%BE%D0%BC.JPG/1920px-%D0%9A%D0%B0%D0%BD%D1%8C%D0%BE%D0%BD%D0%B0_%D0%BD%D0%B0_%D0%A0%D1%83%D1%81%D0%B5%D0%BD%D1%81%D0%BA%D0%B8_%D0%9B%D0%BE%D0%BC.JPG",
    "caption": "Каньонът на Русенски Лом",
    "credit": "Iliana Teneva / Wikimedia Commons, CC BY-SA 4.0"
  },
  {
    "url": "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f1/%D0%92%D0%BE%D0%B4%D0%BD%D0%B8_%D0%BA%D0%BE%D0%BD%D1%87%D0%B5%D1%82%D0%B0_%D0%BA%D0%B0%D0%BD%D1%8C%D0%BE%D0%BD%D0%B0_%D0%BD%D0%B0_%D0%A0%D1%83%D1%81%D0%B5%D0%BD%D1%81%D0%BA%D0%B8_%D0%9B%D0%BE%D0%BC.jpg/1920px-%D0%92%D0%BE%D0%B4%D0%BD%D0%B8_%D0%BA%D0%BE%D0%BD%D1%87%D0%B5%D1%82%D0%B0_%D0%BA%D0%B0%D0%BD%D1%8C%D0%BE%D0%BD%D0%B0_%D0%BD%D0%B0_%D0%A0%D1%83%D1%81%D0%B5%D0%BD%D1%81%D0%BA%D0%B8_%D0%9B%D0%BE%D0%BC.jpg",
    "caption": "Водни кончета край реката",
    "credit": "Iliana Teneva / Wikimedia Commons, CC BY-SA 4.0"
  }
]'::jsonb
where slug = 'p-obretenka-ivanovski-skalni-tsarkvi';

-- проверка
select name, left(about, 60), jsonb_array_length(gallery) from public.trails where slug = 'p-obretenka-ivanovski-skalni-tsarkvi';
