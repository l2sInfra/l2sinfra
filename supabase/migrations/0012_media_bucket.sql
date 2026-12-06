-- ============================================================================
-- 0012 — A bucket to host our own images in
-- ============================================================================
--
-- Every property image on the site is hotlinked from somebody else's server.
-- A sweep of all 88 listing pages on 2026-12-06 found:
--
--   72   encrypted-tbn0.gstatic.com   Google Image SEARCH THUMBNAILS
--   15   builder and competitor sites (signatureglobal, sobha, 99acres,
--        birlaestates, maxestates, investorsclinic, …)
--    1   images.unsplash.com
--
-- One had already broken: investorsclinic.in returned 404 for
-- /properties/signature-global-daxin-vistas while their site itself was up —
-- they moved the file and our page broke. That is the whole problem in one
-- example: the asset was never ours to rely on.
--
-- The 72 gstatic URLs are the worst of it. They are cache URLs from a Google
-- Images results page, not a hosting service: Google rotates and expires them,
-- they are thumbnails (26–42 KB, far below what a hero image needs), and they
-- can disappear together rather than one at a time.
--
-- There is also a copyright dimension, separate from reliability: hotlinking
-- serves builders' and competitors' copyrighted photographs from our pages and
-- spends their bandwidth doing it. For a HARERA-registered agent that is a real
-- exposure.
--
-- This creates somewhere to put our own.
-- ============================================================================

-- Public READ, because these are images on a public marketing site and the
-- renderer must fetch them without a token. Writes are admin-only, below.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media',
  'media',
  true,
  8388608,  -- 8 MB. The client downscales before upload; this is the backstop
            -- for anything that bypasses it.
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- Policies on storage.objects, scoped to this bucket only.
--
-- RLS on storage.objects is already enabled by Supabase; these add to it. They
-- reuse public.is_admin() rather than inventing a second notion of "admin" —
-- it is SECURITY DEFINER over admin_users, so the lookup is not itself subject
-- to RLS. A separate check here could drift from the one guarding every other
-- table, and the whole point of 0003 was that such drift had already happened.
-- ---------------------------------------------------------------------------

drop policy if exists "media_public_read" on storage.objects;
create policy "media_public_read" on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'media');

drop policy if exists "media_admin_insert" on storage.objects;
create policy "media_admin_insert" on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'media' and public.is_admin());

-- Update and delete are separate so a replaced image can be overwritten and a
-- mistake removed, both admin-only. Without delete there is no way to undo an
-- upload, and storage grows forever.
drop policy if exists "media_admin_update" on storage.objects;
create policy "media_admin_update" on storage.objects
  for update
  to authenticated
  using (bucket_id = 'media' and public.is_admin())
  with check (bucket_id = 'media' and public.is_admin());

drop policy if exists "media_admin_delete" on storage.objects;
create policy "media_admin_delete" on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'media' and public.is_admin());

-- Verify: the bucket exists, is public, and carries exactly four policies.
select id, public, file_size_limit, allowed_mime_types
from storage.buckets where id = 'media';

select policyname, cmd
from pg_policies
where schemaname = 'storage' and tablename = 'objects'
  and policyname like 'media_%'
order by policyname;
