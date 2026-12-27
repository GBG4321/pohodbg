-- „Обърнат старт“: маршрутът може да се започне и от двата края. Отмята се в админ панела;
-- тогава „Навигация до старта“ пита от коя точка да започне. Вече е пуснато в базата (27.12.2026).
alter table public.trails add column if not exists reversible boolean not null default false;
