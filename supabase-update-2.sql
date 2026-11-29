-- =========================================================
--  Pohod.bg — добавка №2: най-близък град + "Как да стигнеш"
--  Пусни веднъж: SQL Editor → New query → постави → Run
--  Безопасно е да се пусне и повторно.
-- =========================================================
alter table public.trails add column if not exists city   text;
alter table public.trails add column if not exists access text;

-- пътеките в Русенски Лом получават град Русе
update public.trails set city = 'Русе' where city is null and region = 'rusenski-lom';
