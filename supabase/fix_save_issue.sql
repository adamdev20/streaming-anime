-- ============================================================================
-- FIX: data profil / watchlist / riwayat tidak tersimpan
-- Jalankan SEKALI di Supabase Dashboard -> SQL Editor. Aman dijalankan ulang.
--
-- Penyebab:
--  1. Tabel profiles tidak punya policy INSERT, sehingga upsert (INSERT ... ON
--     CONFLICT) selalu ditolak RLS, termasuk saat hanya mengubah avatar/username.
--  2. Akun yang dibuat sebelum trigger on_auth_user_created terpasang tidak
--     punya baris di profiles. Akibatnya watchlist & watch_history (FK ke
--     profiles) gagal menyimpan.
-- ============================================================================

-- 1. Policy INSERT + UPDATE (dengan WITH CHECK) untuk profil milik sendiri
drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 2. Buat baris profiles untuk semua akun lama yang belum punya
insert into public.profiles (id, username, avatar_url)
select
  u.id,
  coalesce(
    u.raw_user_meta_data->>'username',
    'otaku_' || substr(replace(u.id::text, '-', ''), 1, 8)
  ),
  coalesce(
    u.raw_user_meta_data->>'avatar_url',
    'https://api.dicebear.com/9.x/adventurer/svg?seed=' || substr(u.id::text, 1, 8)
  )
from auth.users u
on conflict do nothing;

-- 3. Policy "for all" harus punya WITH CHECK eksplisit
drop policy if exists "Manage own watch history" on public.watch_history;
create policy "Manage own watch history" on public.watch_history
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Manage own watchlist" on public.watchlist;
create policy "Manage own watchlist" on public.watchlist
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Manage own custom lists" on public.custom_lists;
create policy "Manage own custom lists" on public.custom_lists
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 4. Storage avatar: izinkan hapus file lama milik sendiri
drop policy if exists "Users can delete their own avatar" on storage.objects;
create policy "Users can delete their own avatar"
  on storage.objects for delete using (
    bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]
  );
