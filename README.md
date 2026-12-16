# SnyderStream — Anime & Donghua Streaming (iOS 27 Liquid Glass)

Full-stack Anime & Donghua Streaming Web App powered by **React + TypeScript + Tailwind CSS**, **Cloudflare Pages Functions**, **Supabase**, and **Sanka Vollerei Anime/Donghua API**.

## Fitur Utama
- **Anime & Donghua Switcher:** Beralih instan antara katalog **Anime** Sub Indo dan **Donghua** Sub Indo langsung dari navbar.
- **Responsive iOS 27 Liquid Glass UI:** Floating pill navbar dengan Circular XP Ring, ambient glow adaptif dari poster, dan mobile bottom dock ergonomis.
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
     - Sumber data: `https://api.adamsnyder.my.id/api/stream`


## UI performance & responsive refinements
- Reduced backdrop blur intensity, especially on mobile, while preserving the existing glass theme.
- Added async image decoding for poster images.
- Enabled browser content-visibility for off-screen anime cards.
- Added safe-area spacing, keyboard focus visibility, and reduced-motion support.
- Kept existing routes, API calls, data models, and core layout intact.
