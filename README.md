# LiquidAnime — Crunchyroll-Style Anime Streaming (iOS 27 Liquid Glass)

Full-stack Anime Streaming Web App powered by **React + TypeScript + Tailwind CSS**, **Cloudflare Pages Functions**, **Supabase**, and **`wajik45/wajik-anime-api`**.

## Fitur Utama
- **Multi-Source Streaming:** Beralih instan antara `Otakudesu`, `Kuramanime`, dan `Oploverz`.
- **iOS 27 Liquid Glass UI:** Floating pill navbar dengan Circular XP Ring, ambient glow adaptif dari poster anime, dan mobile bottom dock.
- **Theater Player:** Multi-server & multi-resolusi (360p–1080p), Cinema/Lights-Off Mode, slide-over drawer daftar episode, dan komentar dengan **Spoiler Blur Guard**.
- **Gamification & Community:** Sistem XP (+50 XP/episode +20 XP daily streak), Leveling otomatis via PostgreSQL RPC, Ganti Foto Profil (Upload / Preset Avatar), Global Leaderboard (All-Time & Weekly), serta Watchlist & Crunchylists.

## Cara Setup Cepat
1. **Supabase:** Jalankan isi file `supabase/schema.sql` di **SQL Editor** Supabase.
2. **Backend API:** Deploy `wajik45/wajik-anime-api` (ke Vercel / Railway / VPS / localhost:3001).
3. **Frontend & Cloudflare Pages:**
   - Push folder ini ke repository GitHub.
   - Hubungkan repo ke **Cloudflare Pages** (Build command: `npm run build`, Output directory: `dist`).
   - Tambahkan Environment Variables:
     - `ANIME_API_BASE_URL`
     - `VITE_SUPABASE_URL`
     - `VITE_SUPABASE_ANON_KEY`
