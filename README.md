# SnyderStream — Anime & Donghua Streaming

Anime & Donghua streaming app: React SPA + Cloudflare Worker (Hono) + D1 (Drizzle).

- Website: `https://stream.adamsnyder.my.id`
- Upstream katalog/media: `https://api.adamsnyder.my.id` (SnyderAPI)
- Spesifikasi lengkap proyek: [`SPEC.md`](./SPEC.md)

## Arsitektur

```
Browser
  └─ React SPA (Vite)
       ├─ /api/*  ──►  Cloudflare Worker (Hono)  ──►  D1 (Drizzle)
       │                    └─ cookie sesi httpOnly (tabel sessions)
       └─ fetch katalog/media ──►  https://api.adamsnyder.my.id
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
