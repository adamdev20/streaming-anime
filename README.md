# SnyderStream — Anime & Donghua Streaming

Full-stack Anime & Donghua Streaming Web App powered by **React + TypeScript + Tailwind CSS**, **Cloudflare Pages Functions**, **Supabase**, and **stream-scraper-api** (`https://apiv2.adamsnyder.my.id`).

## Fitur Utama
- **Anime & Donghua Switcher:** Beralih instan antara katalog **Anime** Sub Indo dan **Donghua** Sub Indo langsung dari navbar.
- **Responsive UI:** Floating pill navbar dengan Circular XP Ring, ambient glow adaptif dari poster, dan mobile bottom dock ergonomis.
- **Theater Player:** Multi-server & multi-resolusi, Anti-Popup Shield, Cinema/Lights-Off Mode, slide-over drawer daftar episode, dan komentar dengan **Spoiler Blur Guard**.
- **Gamification & Community:** Sistem XP (+50 XP/episode +20 XP daily streak), Leveling otomatis via PostgreSQL RPC, Ganti Foto Profil (Upload / Preset Avatar), Global Leaderboard (All-Time & Weekly), serta Watchlist & Koleksi List.

## Cara Setup Cepat
1. **Supabase:** Jalankan isi file `supabase/schema.sql` di **SQL Editor** Supabase.
2. **Frontend & Cloudflare Pages:**
   - Push folder ini ke repository GitHub.
   - Hubungkan repo ke **Cloudflare Pages** (Build command: `npm run build`, Output directory: `dist`).
   - Tambahkan Environment Variables:
     - `VITE_SUPABASE_URL`
     - `VITE_SUPABASE_ANON_KEY`
     - `VITE_STREAM_API_URL` (opsional; default `https://apiv2.adamsnyder.my.id`, fallback `NEXT_PUBLIC_STREAM_API_URL`)
     - Base URL dibaca terpusat di `src/services/streamClient.ts` (lihat `.env.example`).


## Struktur Folder
```
src/
  app/          App & router
  components/   layout/ (navbar), anime/ (kartu, poster)
  features/     satu folder per halaman: home, detail, player, schedule, search, leaderboard, profile, auth
  services/     API anime, data user, pencarian poster
  lib/          klien Supabase
  utils/        bantuan umum (nama hari & status)
```
Impor memakai alias `@/`, contoh: `@/services/animeApi`.
