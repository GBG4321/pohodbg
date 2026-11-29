-- =========================================================
--  Pohod.bg — добавка №5: маркировка на пътеката
--  Пусни веднъж: SQL Editor → New query → постави → Run
--  Безопасно е да се пусне и повторно.
-- =========================================================
alter table public.trails add column if not exists marking      text[] not null default '{}';  -- напр. {Червена,Синя} или {Без маркировка}
alter table public.trails add column if not exists marking_note text;                          -- напр. "На места избеляла след моста"
