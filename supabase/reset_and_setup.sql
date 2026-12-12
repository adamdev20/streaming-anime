-- ============================================================================
-- RESET + SETUP LENGKAP (jalankan SEKALI di Supabase -> SQL Editor)
-- PERINGATAN: menghapus data profil, watchlist, riwayat, list, komentar & XP.
-- Akun login (Authentication -> Users) TIDAK dihapus.
-- ============================================================================

drop table if exists public.episode_xp_claims cascade;
drop table if exists public.episode_comments cascade;
drop table if exists public.custom_list_items cascade;
drop table if exists public.custom_lists cascade;
drop table if exists public.watchlist cascade;
drop table if exists public.watch_history cascade;
drop table if exists public.profiles cascade;
drop function if exists public.claim_episode_xp(text, text);
drop function if exists public.handle_new_user() cascade;

-- ============================================================================
-- LIQUIDANIME SUPABASE SCHEMA (Auth, Watchlist, History, Crunchylists,
-- Episode Comments with Spoiler Guard, XP/Leveling RPC, Leaderboard & Avatars)
-- ============================================================================

-- 1. PROFILES TABLE
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  username text unique not null,
  avatar_url text default 'https://api.dicebear.com/9.x/adventurer/svg?seed=AnimeWatcher',
  xp integer default 0 not null,
  weekly_xp integer default 0 not null,
  level integer default 1 not null,
  total_episodes_watched integer default 0 not null,
  streak_days integer default 0 not null,
  last_watched_date date,
  updated_at timestamptz default now()
);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, username, avatar_url)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data->>'username',
      'otaku_' || substr(replace(new.id::text, '-', ''), 1, 8)
    ),
    coalesce(
      new.raw_user_meta_data->>'avatar_url',
      'https://api.dicebear.com/9.x/adventurer/svg?seed=' || substr(new.id::text, 1, 8)
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. WATCH HISTORY (Continue Watching)
create table if not exists public.watch_history (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  anime_slug text not null,
  anime_title text not null,
  poster_url text,
  episode_slug text not null,
  episode_number text not null,
  updated_at timestamptz default now(),
  unique(user_id, anime_slug)
);

-- 3. WATCHLIST
create table if not exists public.watchlist (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  anime_slug text not null,
  anime_title text not null,
  poster_url text,
  created_at timestamptz default now(),
  unique(user_id, anime_slug)
);

-- 4. CUSTOM LISTS (Crunchylists)
create table if not exists public.custom_lists (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  title text not null,
  description text,
  created_at timestamptz default now()
);

create table if not exists public.custom_list_items (
  id uuid default gen_random_uuid() primary key,
  list_id uuid references public.custom_lists(id) on delete cascade not null,
  anime_slug text not null,
  anime_title text not null,
  poster_url text,
  added_at timestamptz default now(),
  unique(list_id, anime_slug)
);

-- 5. EPISODE COMMENTS (With Spoiler Flag)
create table if not exists public.episode_comments (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  episode_slug text not null,
  content text not null,
  is_spoiler boolean default false not null,
  created_at timestamptz default now()
);

-- 6. EPISODE XP CLAIMS (Anti-Farming Log)
create table if not exists public.episode_xp_claims (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  anime_slug text not null,
  episode_slug text not null,
  xp_earned integer not null,
  claimed_at timestamptz default now(),
  unique(user_id, episode_slug)
);

-- 7. SERVER-SIDE XP & LEVELING RPC
create or replace function public.claim_episode_xp(
  p_anime_slug text,
  p_episode_slug text
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_inserted_id uuid;
  v_old_xp integer;
  v_old_level integer;
  v_last_date date;
  v_streak integer;
  v_xp_gain integer := 50;
  v_new_xp integer;
  v_new_level integer;
begin
  if v_user_id is null then
    return jsonb_build_object('claimed', false, 'error', 'Unauthorized');
  end if;

  insert into public.episode_xp_claims (user_id, anime_slug, episode_slug, xp_earned)
  values (v_user_id, p_anime_slug, p_episode_slug, v_xp_gain)
  on conflict (user_id, episode_slug) do nothing
  returning id into v_inserted_id;

  if v_inserted_id is null then
    return jsonb_build_object('claimed', false, 'message', 'Already claimed');
  end if;

  select xp, level, last_watched_date, streak_days
  into v_old_xp, v_old_level, v_last_date, v_streak
  from public.profiles
  where id = v_user_id;

  if v_last_date = current_date - interval '1 day' then
    v_streak := v_streak + 1;
    v_xp_gain := v_xp_gain + 20;
  elsif v_last_date is null or v_last_date < current_date - interval '1 day' then
    v_streak := 1;
  end if;

  v_new_xp := v_old_xp + v_xp_gain;
  v_new_level := floor(sqrt(v_new_xp / 100.0))::integer + 1;

  update public.profiles
  set
    xp = v_new_xp,
    weekly_xp = weekly_xp + v_xp_gain,
    level = v_new_level,
    total_episodes_watched = total_episodes_watched + 1,
    streak_days = v_streak,
    last_watched_date = current_date,
    updated_at = now()
  where id = v_user_id;

  return jsonb_build_object(
    'claimed', true,
    'xp_gained', v_xp_gain,
    'new_xp', v_new_xp,
    'new_level', v_new_level,
    'leveled_up', v_new_level > v_old_level,
    'streak_days', v_streak
  );
end;
$$;

-- 8. ROW LEVEL SECURITY (RLS)
alter table public.profiles enable row level security;
alter table public.watch_history enable row level security;
alter table public.watchlist enable row level security;
alter table public.custom_lists enable row level security;
alter table public.custom_list_items enable row level security;
alter table public.episode_comments enable row level security;
alter table public.episode_xp_claims enable row level security;

drop policy if exists "Public profiles viewable by everyone" on public.profiles;
create policy "Public profiles viewable by everyone" on public.profiles for select using (true);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile" on public.profiles for insert with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Manage own watch history" on public.watch_history;
create policy "Manage own watch history" on public.watch_history for all using (auth.uid() = user_id);

drop policy if exists "Manage own watchlist" on public.watchlist;
create policy "Manage own watchlist" on public.watchlist for all using (auth.uid() = user_id);

drop policy if exists "Manage own custom lists" on public.custom_lists;
create policy "Manage own custom lists" on public.custom_lists for all using (auth.uid() = user_id);

drop policy if exists "Manage own custom list items" on public.custom_list_items;
create policy "Manage own custom list items" on public.custom_list_items for all using (
  exists (select 1 from public.custom_lists where id = list_id and user_id = auth.uid())
);

drop policy if exists "Anyone can read comments" on public.episode_comments;
create policy "Anyone can read comments" on public.episode_comments for select using (true);

drop policy if exists "Authenticated users can post comments" on public.episode_comments;
create policy "Authenticated users can post comments" on public.episode_comments for insert with check (auth.uid() = user_id);

drop policy if exists "Users can delete own comments" on public.episode_comments;
create policy "Users can delete own comments" on public.episode_comments for delete using (auth.uid() = user_id);

drop policy if exists "Users can view own xp claims" on public.episode_xp_claims;
create policy "Users can view own xp claims" on public.episode_xp_claims for select using (auth.uid() = user_id);

-- 9. STORAGE BUCKET FOR CUSTOM AVATARS
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

drop policy if exists "Avatar images are publicly accessible" on storage.objects;
create policy "Avatar images are publicly accessible"
  on storage.objects for select using (bucket_id = 'avatars');

drop policy if exists "Users can upload their own avatar" on storage.objects;
create policy "Users can upload their own avatar"
  on storage.objects for insert with check (
    bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Users can update their own avatar" on storage.objects;
create policy "Users can update their own avatar"
  on storage.objects for update using (
    bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]
  );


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


-- ============================================================================
-- GRANT: tanpa ini Supabase menjawab "permission denied for table ..."
-- (RLS tetap membatasi baris yang boleh dibaca/ditulis).
-- ============================================================================
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

alter default privileges in schema public grant select on tables to anon;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;

-- ============================================================================
-- CEK HASIL (tampil di tab Results): semua angka "policies" harus > 0
-- ============================================================================
select 'profiles (baris)' as item, count(*)::text as nilai from public.profiles
union all select 'auth.users (akun)', count(*)::text from auth.users
union all select 'policies di schema public', count(*)::text from pg_policies where schemaname = 'public'
union all select 'grant authenticated di watchlist',
  string_agg(privilege_type, ', ') from information_schema.role_table_grants
  where table_name = 'watchlist' and grantee = 'authenticated';
