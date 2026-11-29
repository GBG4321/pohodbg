-- =========================================================
--  Pohod.bg — добавка №6: галерия със снимки за всяка пътека
--  Пусни веднъж: SQL Editor → New query → постави → Run
--  Безопасно е да се пусне и повторно.
-- =========================================================
alter table public.trails add column if not exists gallery jsonb not null default '[]';  -- [{url, caption}]
