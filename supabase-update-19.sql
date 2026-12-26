-- Сезон, за който пътеката е подходяща (филтър „Сезон“ на сайта): 'Лятна' и/или 'Зимна'
-- Вече е пуснато в базата (26.12.2026).
alter table trails add column if not exists seasons text[] not null default '{Лятна}';
update trails set seasons = '{Лятна,Зимна}' where region = 'rusenski-lom';
