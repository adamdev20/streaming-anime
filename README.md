# SnyderStream — Anime & Donghua Streaming

Anime & Donghua streaming app: React SPA + Cloudflare Worker (Hono) + D1 (Drizzle).

- Website: `https://stream.adamsnyder.my.id`
- Upstream katalog/media: `https://api.adamsnyder.my.id` (SnyderAPI)
- Spesifikasi lengkap proyek: [`SPEC.md`](./SPEC.md)

## Ringkasan Proyek (untuk developer/AI selanjutnya)

**Apa ini:** aplikasi streaming Anime & Donghua Sub Indo dengan dua katalog
(`/anime`, `/donghua`), akun pengguna, gamifikasi XP/level/streak, watchlist,
riwayat tonton, custom list, komentar per episode, dan leaderboard.

**Data dari mana:**
- Katalog, detail, episode, dan media (iframe/mirror server) berasal dari
  SnyderAPI `https://api.adamsnyder.my.id` (JSON katalog lewat
  route `/api/stream/*` milik Worker ini; tidak menyimpan katalog di D1).
- Data pengguna (akun, sesi, profil, watchlist, riwayat, XP, komentar) disimpan
  di D1 milik sendiri lewat Worker `streaming-anime`.

**Batasan penting yang harus dipatuhi saat mengubah kode:**
- Satu origin: frontend dan API sama domain, jadi tidak ada CORS. Jangan
  menambah header CORS tanpa alasan.
- Auth bukan layanan pihak ketiga: password PBKDF2 (100.000 iterasi, sudah
  diukur aman di Worker Free), sesi cookie `ss_session` HttpOnly/SameSite=Lax.
  Jangan mengganti dengan Supabase/NextAuth dsb tanpa persetujuan.
- `Origin` wajib dicek untuk request yang mengubah data (middleware
  `validateOrigin`, origin salah → 403).
- Rute `/api/*` yang belum terdaftar harus tetap JSON 404 (jangan jadi 401) —
  middleware auth hanya dipasang di path terdaftar.
- Envelope respons selalu `{ ok: true, data }` atau
  `{ ok: false, error: { code, message } }` (lihat `worker/lib/response.ts`).
- URL lama harus tetap jalan (SPA fallback); jangan menghapus rute.
- Semua token warna lewat CSS variable di `src/index.css` (dark default,
  light via `data-theme="light"`), bukan warna hardcoded.

**Fitur utama yang sudah ada:**
- Beranda hero spotlight (dengan poster di mobile), rail Top 10, ongoing.
- Detail judul + daftar episode dengan urutan terbaru/terlama.
- Player theater multi-server/resolusi, auto-fallback server, mirror, anti-popup,
  komentar episode, shortcut keyboard.
- Auth modal, profil (XP/level/rank, avatar preset), watchlist, leaderboard
  all-time + weekly, halaman privacy/terms, 404.

**Yang masih terbuka:**
- Upload avatar ke R2 belum aktif.
- Reset password / verifikasi email belum ada.
- Beberapa detail UI mobile masih diidentifikasi (tap target kecil, dll.) di
  audit terakhir.

**Alur kerja yang disarankan:** baca `SPEC.md` (keputusan terkunci ada di
bagian 2), ubah kode, lalu jalankan `npm run build` + `npx vitest run` sebelum
deploy.

## Sambungan ke scraper

`/api/stream/:provider/:action` (`otakudesu` / `donghive`) diteruskan Worker ke
`stream-scraper-api`. Urutan target: `SCRAPER_URL` → service binding `SCRAPER` →
`https://api.adamsnyder.my.id`. Poster dan player tetap lewat `/proxy` di domain
API, agar skrip pihak ketiga tidak jalan di origin yang memegang cookie sesi.

Urutan deploy:

1. `npx wrangler deploy` di folder scraper (nama Worker harus `stream-scraper-api`).
2. Di folder web: `npm run db:migrate:remote` (kolom `source`, wajib sebelum kode baru).
3. `npm run deploy`.

Dev lokal: salin `.dev.vars.example` ke `.dev.vars`.

## Arsitektur

```
Browser
  └─ React SPA (Vite)
       ├─ /api/*  ──►  Cloudflare Worker (Hono)  ──►  D1 (Drizzle)
       │                    └─ cookie sesi httpOnly (tabel sessions)
       │    └─ /api/stream/* ──►  stream-scraper-api (service binding)
       └─ poster/player ──►  https://api.adamsnyder.my.id/proxy
```

- Satu origin: frontend & API sendiri, tanpa CORS.
- Auth sendiri: email + password (PBKDF2-HMAC-SHA256), sesi cookie `ss_session`.
- Tidak ada Supabase, tidak ada Pages Functions.

## Struktur Folder

```
worker/
  index.ts            # entry Worker: /api/* → Hono, sisanya → ASSETS
  env.ts, types.ts
  db/schema.ts        # skema Drizzle (10 tabel)
  db/client.ts        # factory Drizzle D1
  db/migrations/      # SQL hasil drizzle-kit
  lib/                # password, session, xp, rateLimit, response, http
  middleware/         # requireAuth, validateOrigin
  routes/             # auth, profile, watchlist, history, lists, xp, comments, leaderboard
shared/
  schemas.ts          # validasi Zod dipakai worker & frontend
tests/                # Vitest: logika XP/level, validasi, auth lib, endpoint API
src/                  # React app (migrasi data layer ada di fase berikutnya)
wrangler.toml         # Worker + [assets] + binding D1
drizzle.config.ts
biome.json
```

## Setup

```bash
npm install
```

Dev lokal (dua terminal):

```bash
npm run dev:worker   # wrangler dev di :8787
npm run dev          # vite di :5173 (proxy /api → 127.0.0.1:8787)
```

## Scripts

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run dev:worker` | Worker lokal (`wrangler dev`) |
| `npm run build` | `tsc -b` + `vite build` |
| `npm run typecheck:worker` | Typecheck Worker/`shared` |
| `npm run db:generate` | Generate migrasi Drizzle |
| `npm run db:migrate:local` | Apply migrasi ke D1 lokal |
| `npm run db:migrate:remote` | Apply migrasi ke D1 remote |
| `npm run lint` | Biome check |
| `npm run format` | Biome format |
| `npm test` | Vitest |
| `npm run deploy` | Build + `wrangler deploy` (hanya setelah konfirmasi) |

## Environment

| Variable | Wajib | Default | Fungsi |
| --- | --- | --- | --- |
| `VITE_SNYDER_API_BASE_URL` | Tidak | `https://api.adamsnyder.my.id` | Base URL katalog/media SnyderAPI |

Bindings Worker (lihat `wrangler.toml`): `DB` (D1 `snyderstream-db`), `ASSETS`.

## API

Envelope: `{ ok: true, data }` atau `{ ok: false, error: { code, message } }`.

| Metode | Path | Auth |
| --- | --- | --- |
| GET | `/api/health` | - |
| POST | `/api/auth/register`, `/api/auth/login` | - |
| POST | `/api/auth/logout`, GET `/api/auth/me` | sesi |
| PATCH | `/api/profile` | sesi |
| GET/POST/DELETE | `/api/watchlist`, `/api/watchlist/:slug` | sesi |
| GET/PUT | `/api/history`, `/api/history/:animeSlug` | sesi |
| POST | `/api/xp/claim`, GET `/api/xp/claims` | sesi |
| GET/POST/DELETE | `/api/lists`, `/api/lists/:id`, `/api/lists/:id/items` | sesi |
| GET/POST/DELETE | `/api/episodes/:slug/comments`, `/api/comments/:id` | campuran |
| GET | `/api/leaderboard?mode=all\|weekly` | - |

## Produksi & Deploy

| Item | Nilai |
| --- | --- |
| Domain | `https://stream.adamsnyder.my.id` |
| Worker | `streaming-anime` (Cloudflare Workers + static assets) |
| Database | D1 `snyderstream-db` (binding `DB`) |
| Upstream katalog/media | `https://api.adamsnyder.my.id` |
| Repo GitHub | `https://github.com/adamdev20/streaming-anime` |

Catatan: aplikasi ini berjalan sebagai **Cloudflare Worker dengan static assets**
(`[assets] directory = "./dist"`), bukan Cloudflare Pages Functions. Semua `/api/*`
dilayani Worker (Hono); path lain jatuh ke SPA (`single-page-application`).

Deploy:

```bash
npm run build
npx wrangler deploy   # butuh `wrangler login` atau CLOUDFLARE_API_TOKEN
npx wrangler d1 migrations apply snyderstream-db --remote
```

Smoke test setelah deploy:

```bash
curl https://stream.adamsnyder.my.id/api/health
# {"ok":true,"data":{"status":"ok","service":"snyderstream-api",...}}
curl -i https://stream.adamsnyder.my.id/api/auth/me
# 401 UNAUTHORIZED (belum login) - sesuai harapan
```
