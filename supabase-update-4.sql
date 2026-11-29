-- =========================================================
--  Pohod.bg — добавка №4: коментар и снимка към отзивите за проходимост
--  Пусни веднъж (след supabase-update-3.sql): SQL Editor → New query → Run
--  Безопасно е да се пусне и повторно.
-- =========================================================

-- 1) Коментар и снимка в отзива
alter table public.passability_reports add column if not exists comment    text;
alter table public.passability_reports add column if not exists photo_path text;   -- път в затворената папка report-photos
alter table public.passability_reports drop constraint if exists passability_reports_comment_check;
alter table public.passability_reports add constraint passability_reports_comment_check
  check (comment is null or char_length(comment) <= 300);
alter table public.passability_reports drop constraint if exists passability_reports_photo_check;
alter table public.passability_reports add constraint passability_reports_photo_check
  check (photo_path is null or photo_path like 'pending/%');

grant insert (trail_id, status, name, comment, photo_path) on public.passability_reports to anon, authenticated;

-- 2) Одобреният коментар и снимка се показват публично към пътеката
alter table public.trails add column if not exists passability_comment text;
alter table public.trails add column if not exists passability_photo   text;

-- 3) Затворена папка за снимките от отзиви (макс. 3 MB, само снимки)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-photos', 'report-photos', false, 3145728, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- посетителите могат само да качват в pending/ — не могат да четат, сменят или трият
drop policy if exists "report photos: anyone upload" on storage.objects;
create policy "report photos: anyone upload" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'report-photos' and name like 'pending/%');

-- само админите ги виждат и трият
drop policy if exists "report photos: admin read" on storage.objects;
create policy "report photos: admin read" on storage.objects
  for select to authenticated
  using (bucket_id = 'report-photos' and public.is_admin());

drop policy if exists "report photos: admin delete" on storage.objects;
create policy "report photos: admin delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'report-photos' and public.is_admin());
