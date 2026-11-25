-- =========================================================
--  Еко пътеки — добавка №1: цвят на пътеката + обекти (мост, заслон, чешма)
--  Пусни веднъж: SQL Editor → New query → постави → Run
--  Безопасно е да се пусне и повторно.
-- =========================================================
alter table public.trails add column if not exists color text not null default '#2F6B4F';
alter table public.trails add column if not exists pois  jsonb not null default '[]';
