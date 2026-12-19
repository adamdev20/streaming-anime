# SnyderStream — Anime & Donghua Streaming

Full-stack Anime & Donghua Streaming Web App powered by **React + TypeScript + Tailwind CSS**, **Vite**, **Cloudflare Pages**, **Supabase**, dan **stream-scraper-api** (`https://apiv2.adamsnyder.my.id`).

- Website: `https://stream.adamsnyder.my.id`
- Backend API: [`adamdev20/stream-scraper-api`](https://github.com/adamdev20/stream-scraper-api)

## Fitur Utama

### Katalog & Navigasi
- **Anime & Donghua Switcher:** beralih instan antara katalog **Anime** Sub Indo dan **Donghua** Sub Indo langsung dari navbar.
- **Beranda:** hero spotlight, daftar ongoing/completed, pencarian, dan jadwal rilis per hari.
- **Detail judul:** informasi lengkap, genre, sinopsis yang bisa diperluas, daftar episode dengan pencarian dan urutan terbaru/terlama, penanda episode sudah ditonton, serta tombol lanjut menonton.
- **Responsive UI:** floating pill navbar dengan XP ring, accent/ambient glow dari poster, mobile bottom dock, dan loading skeleton.

### Theater Player
- **Multi-server & multi-resolusi:** server diurutkan berdasarkan keandalan host (DesuStream/MP4Upload/DTube diutamakan; Mega/VidHide/Dailymotion/Odysee/YouUpload dihindari).
- **Auto fallback server:** jika server terpilih gagal, player otomatis mencoba kandidat berikutnya; server aktif tetap bisa diganti manual.
- **Proxy playback aman:** video/iframe diputar lewat `/proxy` milik `stream-scraper-api`, termasuk dukungan CDN `googlevideo.com` untuk DesuStream.
- **Peringatan host rapuh:** jika server yang dipakai berasal dari host yang sering gagal, player menampilkan peringatan agar mudah pindah server.
- **Kontrol pemutaran:** Anti-Popup Shield (dengan peringatan kompatibilitas sandbox), Cinema/Lights-Off Mode, tombol Ganti Server, buka di tab baru, dan drawer daftar episode dengan pencarian.
- **Shortcut keyboard:** `←`/`→` pindah episode, `S` ganti server, `L` mode bioskop, `E` buka/tutup daftar episode, `Esc` tutup overlay.
- **Komentar episode:** komentar dengan **Spoiler Blur Guard**; kegagalan memuat komentar tidak mengganggu pemutaran video.

### Reliability & UX
- **Client API terpusat** di `src/services/streamClient.ts`: base URL dapat dikonfigurasi, validasi ID/path traversal, envelope sukses/error konsisten, dan pesan error ramah pengguna (`VALIDATION_ERROR`, `FORBIDDEN_HOST`, `UPSTREAM_BLOCKED`, `UPSTREAM_TIMEOUT`, `UPSTREAM_RATE_LIMITED`, `PARSE_FAILED`, dll.).
- **Timeout 30 detik + AbortController + in-flight dedupe:** request yang sama tidak dikirim berulang saat halaman membutuhkan data bersamaan.
- **Fallback data lama:** field legacy API tetap didukung dan fallback provider tetap berjalan bila provider utama tidak menghasilkan link.
- **Stale badge:** menampilkan penanda bila data berasal dari cache stale API.
- **Local watch history & resume:** riwayat terakhir disimpan lokal sehingga bisa lanjut menonton meski belum login.
- **Filter placeholder:** episode placeholder Otakudesu (`pembatas-episode-*`) tidak ditampilkan.

### Performance
- **Route-level code splitting:** halaman di-lazy-load dengan `React.lazy` + `Suspense` sehingga bundle awal lebih kecil.
- **Manual vendor chunks:** React, Supabase, dan vendor lain dipisah di Vite.
- **Optimasi gambar:** `PosterImage` memakai `loading="lazy"` + `decoding="async"` secara default, dengan `eager`/`fetchPriority="high"` untuk poster hero dan detail.
- **Daftar panjang:** `content-visibility: auto` pada kartu anime dan sel episode; daftar server/filter episode di-memoize.
- **Preconnect:** `preconnect`/`dns-prefetch` ke origin API dan Google Fonts.

### Akun, Gamifikasi & Komunitas (Supabase)
- **Autentikasi & profil:** login/register, avatar preset/upload, level dan rank.
- **XP & streak:** +50 XP per episode, bonus daily streak, leveling melalui PostgreSQL RPC.
- **Leaderboard:** peringkat global all-time dan weekly.
- **Watchlist & Koleksi:** simpan anime ke daftar saya dan custom list.
- **Komentar:** diskusi per episode dengan spoiler blur.

## Tech Stack
- **React 18 + TypeScript + Vite 6**
- **Tailwind CSS 3**
- **Supabase** (`@supabase/supabase-js`) untuk auth, database, profil, komentar, XP, dan leaderboard
- **Cloudflare Pages** untuk hosting frontend + Pages Functions (`functions/api/*`)
- **stream-scraper-api** untuk data scraping & proxy media

## Arsitektur Singkat

```
Browser
  │
  ├─ React app (src/)
  │    ├─ lazy-loaded pages (home, detail, player, schedule, search, leaderboard, profile)
  │    ├─ services/animeApi.ts     → normalisasi + ranking server + fallback
  │    ├─ services/streamClient.ts → envelope, timeout, dedupe, toProxyUrl
  │    └─ services/userService.ts  → Supabase queries/RPC
  │
  ├─ Supabase (auth, profil, komentar, XP, leaderboard, watchlist)
  │
  └─ stream-scraper-api (https://apiv2.adamsnyder.my.id)
       ├─ /api/stream/otakudesu/*  (Anime)
       ├─ /api/stream/donghive/*   (Donghua)
       └─ /proxy?url=...           (iframe, video/range, poster, m3u8)
```

Opsional: Cloudflare Pages Functions di `functions/api/[[path]].ts` dan `functions/api/img.ts` dapat mem-proxy request `/api/*` dan `/api/img` ke backend agar allowlist & hotlink handling tetap terpusat di Worker.

## Cara Setup Cepat

1. **Install dependency**
   ```bash
   npm install
   ```

2. **Supabase**
   - Buat project Supabase.
   - Jalankan isi `supabase/schema.sql` di **SQL Editor** Supabase.
   - File `supabase/fix_save_issue.sql` dan `supabase/reset_and_setup.sql` tersedia untuk perbaikan/reset setup bila diperlukan.

3. **Environment variables**
   - Copy `.env.example` menjadi `.env` lalu isi:
     - `VITE_SUPABASE_URL`
     - `VITE_SUPABASE_ANON_KEY`
     - `VITE_STREAM_API_URL` (opsional; default `https://apiv2.adamsnyder.my.id`)
   - Jangan pernah commit nilai secret/anon key production ke repository.

4. **Jalankan lokal**
   ```bash
   npm run dev
   ```

5. **Build & deploy ke Cloudflare Pages**
   - Build command: `npm run build`
   - Output directory: `dist`
   - Tambahkan environment variables `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, dan opsional `VITE_STREAM_API_URL` di pengaturan Cloudflare Pages.
   - Untuk Pages Functions (opsional): `STREAM_API_BASE_URL` atau `ANIME_API_BASE_URL` (default `https://apiv2.adamsnyder.my.id`).

## Scripts

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Menjalankan Vite dev server |
| `npm run build` | Type-check (`tsc -b`) lalu build production ke `dist/` |
| `npm run preview` | Preview hasil build production secara lokal |

## Environment Variables

| Variable | Wajib | Default | Fungsi |
| --- | --- | --- | --- |
| `VITE_SUPABASE_URL` | Ya | - | URL project Supabase |
| `VITE_SUPABASE_ANON_KEY` | Ya | - | Anon/publishable key Supabase |
| `VITE_STREAM_API_URL` | Tidak | `https://apiv2.adamsnyder.my.id` | Base URL stream-scraper-api di frontend |
| `NEXT_PUBLIC_STREAM_API_URL` | Tidak | - | Fallback nama env lama untuk base URL API |
| `STREAM_API_BASE_URL` | Tidak | `https://apiv2.adamsnyder.my.id` | Base URL untuk Cloudflare Pages Functions |
| `ANIME_API_BASE_URL` | Tidak | - | Alias lama untuk `STREAM_API_BASE_URL` |

Base URL API dibaca terpusat di `src/services/streamClient.ts`.

## Rute Aplikasi

| Path | Halaman |
| --- | --- |
| `/` | Redirect ke `/anime` atau `/donghua` terakhir |
| `/anime`, `/donghua` | Beranda sesuai sumber |
| `/:source/schedule` | Jadwal rilis |
| `/:source/search` | Pencarian judul |
| `/:source/detail/:animeId` | Detail judul & daftar episode |
| `/:source/watch/:episodeId` | Player episode |
| `/watchlist` | Daftar saya & koleksi |
| `/leaderboard` | Peringkat global |
| `/profile` | Profil & pengaturan akun |

## Struktur Folder

```
.
├─ functions/
│  └─ api/
│     ├─ [[path]].ts            # Proxy opsional /api/* ke stream-scraper-api
│     └─ img.ts                 # Alias proxy gambar /api/img
├─ src/
│  ├─ app/                      # App shell, router ringan, lazy route
│  ├─ components/
│  │  ├─ anime/                 # AnimeCard, PosterImage
│  │  ├─ common/                # StaleBadge, dll.
│  │  └─ layout/                # Navbar
│  ├─ features/                 # home, detail, player, schedule, search, leaderboard, profile, auth
│  ├─ lib/                      # Klien Supabase
│  ├─ services/
│  │  ├─ animeApi.ts            # Normalisasi data, ranking server, resolver
│  │  ├─ streamClient.ts        # Fetch API terpusat, error envelope, proxy URL
│  │  ├─ userService.ts         # Auth/profile/XP/leaderboard/watchlist/komentar
│  │  └─ localHistory.ts        # Riwayat tonton lokal
│  ├─ utils/                    # Helper locale & status
│  ├─ index.css                 # Style global + Tailwind
│  └─ main.tsx                  # Entry React
├─ supabase/                    # schema.sql & SQL pendukung
├─ index.html
├─ vite.config.ts               # Alias @ + manual vendor chunks
└─ package.json
```

Impor memakai alias `@/`, contoh: `@/services/animeApi`.

## Catatan Pengembangan
- Kontrak API dipertahankan: envelope sukses/error, endpoint lama, dan field fallback legacy tetap didukung.
- Action `server` tidak di-cache agresif; hasil resolve hanya di-cache singkat di memori + in-flight dedupe.
- ID dari route divalidasi terhadap path traversal sebelum dikirim ke API.
- Sebelum deploy, jalankan `npm run build` dan verifikasi minimal halaman detail + player satu episode.
- Server upstream seperti Mega/YouUpload/VidHide/Dailymotion/Odysee dapat berubah atau dihapus sewaktu-waktu; player akan memprioritaskan host andal dan memberi peringatan jika memakai host rapuh.
