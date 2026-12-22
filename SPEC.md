# SPEC.md - Overhaul SnyderStream (UI + migrasi Supabase → Cloudflare)

> Dokumen ini adalah hasil grilling 3 ronde. Semua keputusan di bawah sudah
> dikonfirmasi user. Implementasi dimulai di sesi baru, mengikuti fase 1-9 di
> bagian 12. Jangan mengubah keputusan tanpa bertanya lagi.

Proyek: `C:\Users\Administrator\Desktop\ooooo\streaming-anime-main (2)\streaming-anime-main`
Produksi: `stream.adamsnyder.my.id` (Worker Cloudflare `streaming-anime`)
Upstream katalog/media: `https://api.adamsnyder.my.id` (satu layanan dengan apiv2)
Referensi desain: `https://laftel.tv/id`
Panduan repo: `C:\Users\Administrator\AGENTS.md`

---

## 1. Tujuan

1. Overhaul UI SnyderStream agar modern, interaktif, responsif, tetap ringan.
2. Migrasi penuh layanan user dari Supabase ke Cloudflare (Workers + D1 + auth sendiri).
3. Hapus ikon `</>` di header; tautan API hanya di footer bertema laftel.
4. Perbaiki bug fungsional dan bersihkan elemen UI "AI slop".
5. E2E testing menyeluruh setelah implementasi.

---

## 2. Keputusan terkunci

### Ronde 1
| # | Keputusan |
|---|---|
| Q1 | Mulai bersih: D1 kosong, user lama daftar ulang, tidak ada migrasi data Supabase. |
| Q2 | Auth sendiri di Worker: email+password, PBKDF2 WebCrypto, sesi cookie httpOnly, tabel `users` & `sessions` di D1. |
| Q3 | Cloudflare Workers + static assets (`wrangler.toml`, `[assets]`), bukan Pages. |
| Q4 | Tema default **Dark Mode** ala Netflix (latar `#0d0d0f`/`#141414`, surface `#18181b`, border hairline `white/10`, teks putih bersih, aksen merah `#e50914` secukupnya untuk CTA/indikator aktif/badge ranking), dengan **toggle Light Mode opsional** yang tersimpan di `localStorage` (`snyder:theme`); player selalu bernuansa gelap. |
| Q5 | Semua rute lama dipertahankan, restyle total, tambah detail UX ala laftel. |
| Q6 | Footer meniru struktur kolom laftel dengan isi jujur; link API hanya di footer. |
| Q7 | Playwright lokal bila MCP tidak tersedia; laporkan hasil apa adanya. |

### Ronde 2
| # | Keputusan |
|---|---|
| Q1 | PBKDF2-HMAC-SHA256, **100.000 iterasi** (fallback 50.000 hanya jika terkena batas CPU Workers Free), salt acak 16 byte, token sesi 32 byte; D1 menyimpan hash SHA-256 token. Cookie `HttpOnly; SameSite=Lax; Secure` dinamis (HTTPS saja). Sliding expiry 30 hari, update `expires_at` hanya jika sisa < 15 hari. Validasi header `Origin` untuk mutasi `/api/*`. |
| Q2 | Cakupan API: auth, profil, watchlist, riwayat, custom list, klaim XP, komentar, leaderboard. Leaderboard hanya field publik. Komentar maks 500 karakter, plain text, hapus milik sendiri, rate limit 5/menit/user. Streak memakai zona waktu jelas. Tambah halaman `/privacy` & `/terms`. |
| Q3 | Rute UI tak dikenal → halaman NotFound SPA. `/api/*` tak dikenal → JSON 404. `run_worker_first` untuk `/api/*`. Tidak ada `_redirects` (sudah dicek: tidak ada). |
| Q4 | Login gagal: 10 per IP+email / 10 menit → 429. Daftar: 5 per IP / jam. Pakai `CF-Connecting-IP` + fallback dev. Pesan login generik. Baris rate-limit lama dibersihkan lazy. |
| Q5 | Username wajib saat daftar, Zod 3-20 `[A-Za-z0-9_]`, unik case-insensitive. Email lowercase + trim, unik. |
| Q6 | Avatar: preset default + URL eksternal tervalidasi ketat (`https://`, batas panjang, `referrerPolicy="no-referrer"`, fallback `onError`). Abstraksi storage disiapkan untuk R2 nanti. |
| Q7 | `wrangler` & `playwright` sebagai devDependency; D1 dibuat via MCP Cloudflare; deploy final lewat MCP setelah konfirmasi user. |

### Ronde 3
| # | Keputusan |
|---|---|
| Q1 | Siapkan semua file + D1 via MCP. **Deploy produksi hanya via MCP setelah konfirmasi user di tahap akhir.** |
| Q2 | Hapus dev proxy `/api` → apiv2. Seluruh upstream memakai `https://api.adamsnyder.my.id` lewat satu konstanta terpusat `VITE_SNYDER_API_BASE_URL`. Audit `/api/img` sebelum menghapus `functions/`. |
| Q3 | Mulai PBKDF2 100.000; ukur di Worker sungguhan saat deploy; turun ke 50.000 hanya jika terbukti kena batas CPU. Laporkan hasil. |

### Stack modern (preferensi user)
- React 18 + Vite 6 (dipertahankan, bukan Next.js/TanStack Start).
- TanStack Router (ganti `src/app/router.ts`), URL lama tetap kompatibel.
- TanStack Query untuk semua fetch SnyderAPI (cache, dedupe, retry, skeleton).
- Hono untuk `/api/*` di Worker.
- Drizzle ORM + drizzle-kit untuk skema/migrasi D1.
- Zod untuk validasi payload API dan form.
- Tailwind 3 + lucide-react. Radix/shadcn hanya jika benar-benar dipakai; default: tidak.
- Animasi: CSS transitions + View Transitions API, tanpa library animasi besar.
- Biome untuk lint/format. npm (bun tidak tersedia).

---

## 3. Arsitektur target

```
Browser
  └─ React SPA (Vite, TanStack Router + Query, Tailwind)
       ├─ /api/*  ──►  Cloudflare Worker (Hono)  ──►  D1 (Drizzle)
       │                    └─ cookie sesi (D1 sessions)
       └─ fetch katalog/media ──►  https://api.adamsnyder.my.id
                                    (SnyderAPI: /api/stream/*, /proxy)

Worker "streaming-anime" (stream.adamsnyder.my.id)
  ├─ /api/*      → Hono (run_worker_first)
  └─ selain itu  → ASSETS (dist/) dengan SPA fallback
```

Tidak ada Supabase, tidak ada Pages Functions, tidak ada CORS antar-origin untuk
API sendiri (frontend & API satu origin).

---

## 4. Skema D1

Semua timestamp `INTEGER` (epoch milidetik) kecuali tanggal kalender `TEXT`
(`YYYY-MM-DD`, zona WIB). ID = UUID string yang dibuat server (`crypto.randomUUID`).

### 4.1 Tabel

Total: **10 tabel** (`users`, `sessions`, `profiles`, `watch_history`, `watchlist`,
`custom_lists`, `custom_list_items`, `episode_comments`, `episode_xp_claims`,
`auth_attempts`). Semua diimplementasikan di `worker/db/schema.ts`.

**users** (kredensial + identitas login)
| kolom | tipe | catatan |
|---|---|---|
| id | TEXT PK | UUID |
| email | TEXT NOT NULL UNIQUE | lowercase + trim |
| username | TEXT NOT NULL UNIQUE COLLATE NOCASE | 3-20, `[A-Za-z0-9_]` |
| password_hash | TEXT NOT NULL | `pbkdf2$sha256$100000$<salt b64>$<hash b64>` |
| created_at | INTEGER NOT NULL | |
| updated_at | INTEGER NOT NULL | |

**sessions**
| kolom | tipe | catatan |
|---|---|---|
| id | TEXT PK | SHA-256 hex dari token cookie |
| user_id | TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE | |
| created_at | INTEGER NOT NULL | |
| expires_at | INTEGER NOT NULL | 30 hari, sliding |
| ua | TEXT | opsional |
| ip | TEXT | opsional |

**profiles** (data publik profil)
| kolom | tipe | catatan |
|---|---|---|
| user_id | TEXT PK REFERENCES users(id) ON DELETE CASCADE | |
| avatar_url | TEXT NOT NULL | preset/URL |
| xp | INTEGER NOT NULL DEFAULT 0 | |
| weekly_xp | INTEGER NOT NULL DEFAULT 0 | |
| weekly_xp_week | TEXT | ISO week WIB, untuk reset mingguan |
| level | INTEGER NOT NULL DEFAULT 1 | |
| total_episodes_watched | INTEGER NOT NULL DEFAULT 0 | |
| streak_days | INTEGER NOT NULL DEFAULT 0 | |
| last_watched_date | TEXT | `YYYY-MM-DD` WIB |
| updated_at | INTEGER NOT NULL | |

**watch_history**
`id TEXT PK, user_id TEXT NOT NULL, anime_slug TEXT NOT NULL, anime_title TEXT NOT NULL, poster_url TEXT, episode_slug TEXT NOT NULL, episode_number TEXT NOT NULL, updated_at INTEGER NOT NULL, UNIQUE(user_id, anime_slug)`

**watchlist**
`id TEXT PK, user_id TEXT NOT NULL, anime_slug TEXT NOT NULL, anime_title TEXT NOT NULL, poster_url TEXT, created_at INTEGER NOT NULL, UNIQUE(user_id, anime_slug)`

**custom_lists**
`id TEXT PK, user_id TEXT NOT NULL, title TEXT NOT NULL, description TEXT, created_at INTEGER NOT NULL`

**custom_list_items**
`id TEXT PK, list_id TEXT NOT NULL REFERENCES custom_lists(id) ON DELETE CASCADE, anime_slug TEXT NOT NULL, anime_title TEXT NOT NULL, poster_url TEXT, added_at INTEGER NOT NULL, UNIQUE(list_id, anime_slug)`

**episode_comments**
`id TEXT PK, user_id TEXT NOT NULL, episode_slug TEXT NOT NULL, content TEXT NOT NULL, is_spoiler INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL`
Index: `(episode_slug, created_at DESC)`.

**episode_xp_claims** (anti-farming)
`id TEXT PK, user_id TEXT NOT NULL, anime_slug TEXT NOT NULL, episode_slug TEXT NOT NULL, xp_earned INTEGER NOT NULL, claimed_at INTEGER NOT NULL, UNIQUE(user_id, episode_slug)`

**auth_attempts** (rate limit)
`id INTEGER PK AUTOINCREMENT, scope TEXT NOT NULL, key TEXT NOT NULL, created_at INTEGER NOT NULL`
Index: `(scope, key, created_at)`. Baris lebih tua dari 24 jam dihapus lazy.

### 4.2 Logika XP & level (port dari RPC Supabase)
- +50 XP per episode klaim pertama; +20 bonus bila menonton kemarin (streak).
- Streak: jika `last_watched_date == hari ini - 1` → `streak + 1`; jika lebih lama/null → `streak = 1`; jika hari yang sama → tidak menambah streak.
- `level = floor(sqrt(xp / 100)) + 1`.
- `weekly_xp` direset bila `weekly_xp_week` != ISO week berjalan (WIB) saat klaim.
- Tanggal dihitung WIB: `new Date(now + 7h).toISOString().slice(0,10)`.
- Klaim idempoten: `INSERT ... ON CONFLICT DO NOTHING RETURNING id`; tanpa hasil → `{claimed:false,message:'Already claimed'}`; jika sukses, update profil. Pelanggaran UNIQUE juga diperlakukan sebagai "already claimed".
- D1 tidak punya transaksi interaktif; gunakan `db.batch()` untuk update profil atomik.

### 4.3 Migrasi
- Skema Drizzle: `worker/db/schema.ts`; output SQL: `worker/db/migrations/`.
- Terapkan via MCP `d1_query` per file migrasi (atau `wrangler d1 migrations apply` bila token tersedia).
- Nama database: **`snyderstream-db`** (dibuat di fase 2; `database_id` diisi di `wrangler.toml`).

---

## 5. API `/api/*` (Hono)

Envelope:
```json
{ "ok": true, "data": { } }
{ "ok": false, "error": { "code": "CODE", "message": "..." } }
```
Kode error: `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`, `INTERNAL_ERROR`.

### 5.1 Endpoint
| Metode | Path | Auth | Fungsi |
|---|---|---|---|
| GET | `/api/health` | - | status ringkas |
| POST | `/api/auth/register` | - | `{email, username, password}` → buat user+profil, set cookie |
| POST | `/api/auth/login` | - | `{email, password}` → cookie |
| POST | `/api/auth/logout` | sesi | hapus sesi + cookie |
| GET | `/api/auth/me` | sesi | user publik + profil |
| PATCH | `/api/profile` | sesi | `{username?, avatar_url?}` |
| GET | `/api/watchlist` | sesi | daftar |
| POST | `/api/watchlist` | sesi | `{anime_slug, anime_title, poster_url}` |
| DELETE | `/api/watchlist/:slug` | sesi | hapus |
| GET | `/api/watchlist/:slug` | sesi | `{in_watchlist: boolean}` |
| GET | `/api/history` | sesi | riwayat terbaru |
| GET | `/api/history/:animeSlug` | sesi | riwayat satu judul |
| PUT | `/api/history` | sesi | upsert progres |
| POST | `/api/xp/claim` | sesi | `{anime_slug, episode_slug}` |
| GET | `/api/xp/claims?anime_slug=` | sesi | episode yang sudah diklaim |
| GET | `/api/lists` | sesi | custom list + item |
| POST | `/api/lists` | sesi | `{title, description?}` |
| DELETE | `/api/lists/:id` | sesi | hapus milik sendiri |
| POST | `/api/lists/:id/items` | sesi | `{anime_slug, anime_title, poster_url}` |
| DELETE | `/api/lists/:id/items/:itemId` | sesi | hapus item milik sendiri |
| GET | `/api/episodes/:episodeSlug/comments` | - | maks 100, terbaru |
| POST | `/api/episodes/:episodeSlug/comments` | sesi | `{content, is_spoiler}` maks 500 char, 5/menit |
| DELETE | `/api/comments/:id` | sesi | hanya pemilik |
| GET | `/api/leaderboard?mode=all\|weekly` | - | maks 100 |
| * | `/api/*` lainnya | - | JSON 404 |

### 5.2 Keamanan
- Password: PBKDF2-HMAC-SHA256, 100.000 iterasi, salt 16 byte, key 32 byte, `crypto.subtle`, perbandingan waktu-konstan.
- Sesi: token 32 byte acak (`crypto.getRandomValues`), cookie menyimpan token mentah, D1 menyimpan SHA-256 hex. Cookie `ss_session`: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=30 hari`, `Secure` hanya bila `request.url` https.
- Mutasi `/api/*`: wajib `Origin` sama dengan origin request (atau origin dev yang diizinkan); jika tidak cocok/hilang → 403.
- Login gagal → pesan generik "Email atau password salah".
- Leaderboard hanya: `rank, username, avatar_url, xp, weekly_xp, level`. Tidak ada email, hash, salt, user id.
- Komentar dikembalikan sebagai teks; frontend merender sebagai text node (tanpa `dangerouslySetInnerHTML`).
- Rate limit key IP: `CF-Connecting-IP` → fallback `127.0.0.1` saat dev.

---

## 6. Pemetaan upstream SnyderAPI

### 6.1 Satu konstanta terpusat
- `.env.example` / env: `VITE_SNYDER_API_BASE_URL=https://api.adamsnyder.my.id`
- `src/services/streamClient.ts`: `DEFAULT_STREAM_API_BASE_URL = 'https://api.adamsnyder.my.id'` (env `VITE_SNYDER_API_BASE_URL` diutamakan).
- Jangan ada `apiv2.adamsnyder.my.id` di kode, config, README, env, atau HTML.

### 6.2 File yang menyebut upstream (hasil grep)
| File | Lokasi | Aksi |
|---|---|---|
| `src/services/streamClient.ts:9` | default base URL | ganti ke api.adamsnyder.my.id |
| `src/vite-env.d.ts:6` | komentar | perbarui nama env & URL |
| `index.html:10-11` | preconnect/dns-prefetch apiv2 | ganti host |
| `vite.config.ts:26-31` | dev proxy `/api` → apiv2 | ganti proxy `/api` → `http://127.0.0.1:8787` (wrangler dev) |
| `README.md` | banyak | tulis ulang untuk arsitektur Cloudflare |
| `.env.example` | env Supabase | ganti dengan env baru |

### 6.3 Audit `/api/img` & proxy lokal sebelum hapus `functions/`
- Grep `src/` untuk `/api/img`, `api/img`, `/api/`: **tidak ada pemakaian** di frontend.
- Poster/media frontend memakai `toProxyUrl()` → langsung `https://api.adamsnyder.my.id/proxy?url=...`.
- `functions/api/img.ts` dan `functions/api/[[path]].ts` hanya dipakai oleh deployment Pages lama, bukan kode frontend.
- CORS `https://api.adamsnyder.my.id` = `Access-Control-Allow-Origin: *`; header `X-API-Key`, `Range`, `If-Range` diizinkan; `/proxy` merespons 200 (X-RateLimit 900/menit).
- Kesimpulan: aman menghapus `functions/` setelah memastikan halaman PosterImage/Player memakai `toProxyUrl` langsung (sudah demikian).

---

## 7. Routing frontend (TanStack Router)

Semua URL lama identik; tambahan `/privacy`, `/terms`, dan NotFound.

| URL | Halaman | Catatan |
|---|---|---|
| `/` | redirect | ke sumber terakhir (`localStorage snyder:source`) atau `/anime` |
| `/anime`, `/donghua` | Home | |
| `/:source/schedule` | Schedule | |
| `/:source/search` | Search | |
| `/:source/detail/:animeId` | Detail | |
| `/:source/watch/:episodeId` | Player | wajib login (perilaku lama) |
| `/watchlist` | Profil tab Daftar Saya | |
| `/leaderboard` | Leaderboard | |
| `/profile` | Profil | |
| `/privacy` | Privacy | statis ringan |
| `/terms` | Terms | statis ringan |
| lainnya | NotFound | tombol kembali ke beranda |

- `src/app/router.ts` dihapus/digantikan; gunakan route tree berbasis kode (tanpa plugin file-based) agar eksplisit dan bundle tetap kecil.
- Helper `buildPath`/`navigate` diganti typed `Link`/`useNavigate`; state `animeTitle`/`posterUrl` dipertahankan via `state` rute (atau query cache).
- `source` divalidasi (`anime`/`donghua`).

---

## 8. Design system (adaptasi laftel, bukan salinan brand)

### 8.1 Token tema (`src/index.css`, CSS variables + Tailwind)
Referensi utama: **Netflix Web Redesign** (screenshot user). Dark adalah default.

| Token | Dark (default) | Light (opsional) |
|---|---|---|
| `--bg` | `#0d0d0f` | `#FFFFFF` |
| `--bg-subtle` | `#141414` | `#F5F5F6` |
| `--surface` | `#18181b` | `#FFFFFF` |
| `--surface-2` | `#1f1f23` | `#F2F2F4` |
| `--surface-3` | `#242429` | `#E9E9EC` |
| `--border` | `rgba(255,255,255,.1)` | `rgba(15,15,18,.1)` |
| `--border-strong` | `rgba(255,255,255,.2)` | `rgba(15,15,18,.2)` |
| `--text` | `#FFFFFF` | `#101014` |
| `--text-muted` | `#A1A1AA` | `#5B5B66` |
| `--text-faint` | `#6B6B72` | `#86868F` |
| `--accent` | `#E50914` | `#E50914` |
| `--accent-hover` | `#F6121D` | `#F6121D` |
| `--accent-press` | `#B20710` | `#B20710` |
| `--accent-soft` | `rgba(229,9,20,.14)` | `rgba(229,9,20,.1)` |

- Aksen merah **hanya** untuk CTA utama, indikator aktif, dan badge ranking. Bukan warna global.
- Radius konsisten via token: `--radius-sm 6px / md 10px / lg 14px / xl 20px` (Tailwind `rounded-md`/`rounded-lg`). Tidak ada `!important` radius.
- Font: satu keluarga modern (Plus Jakarta Sans 400-800 via Google Fonts, `display=swap`), fallback system-ui. Nunito dihapus.
- Tema disimpan di `localStorage` (`snyder:theme`), diterapkan via `data-theme` di `<html>`; skrip inline kecil di `index.html` mencegah flash. Provider: `src/features/theme/ThemeProvider.tsx`, helper `src/lib/theme.ts`.
- Player: selalu latar gelap (`#070708`) independen dari tema.

### 8.2 Navigasi
- Header satu baris: wordmark teks `SnyderStream`, navigasi utama (`Anime`, `Donghua`, `Jadwal`, `Watchlist`, `Leaderboard`), search cepat, toggle tema, dan tombol Masuk/Profil. Transparan di atas hero, lalu bertransisi ke background solid tipis saat scroll. **Tanpa ikon `</>` / tautan API docs** (dulu `Navbar.tsx:124-134`).
- Mobile: bottom dock (Beranda, Jadwal, Cari, Daftarku, Peringkat), tetap menghormati `safe-area-inset`.

### 8.3 Footer (ringkas, struktur horizontal ala Laftel)
- Tampil di semua rute kecuali player.
- Latar gelap solid; wordmark `SnyderStream` redup di kiri; satu baris link dipisah `|`: `Tentang`, `API Docs (https://api.adamsnyder.my.id)`, `Privacy Policy`, `Terms of Use`, `Ekosistem (https://adamsnyder.my.id)`; lalu metadata singkat & copyright jujur.
- Link `api.adamsnyder.my.id` **hanya** ada di footer.
- Tidak mengarang kontak, WhatsApp, media sosial, alamat, atau klaim kemitraan.

### 8.4 Aturan anti-"AI slop"
- Hapus glassmorphism berlapis (`panel`, `panel-float`, `glass-bar` diganti surface solid + border tipis).
- Hapus bar oranye global `main h2::before` dan hack `main h2 > svg { display:none }`.
- Tombol sentence case (bukan uppercase paksa), tanpa border tebal + shadow keras.
- Satu sistem radius; tidak campur nilai arbitrary `rounded-[20px]`…`rounded-[32px]`.
- Hapus progress bar palsu `w-2/3` (`HomePage.tsx:321-323`) → chip "Lanjut episode N".
- Hapus glow blob dekoratif (`DetailPage.tsx:242-249`, `HomePage.tsx:256-257`) atau ganti dengan efek tipis yang berguna.
- Label XP menampilkan hasil nyata, bukan "+50 XP" statis (`PlayerPage.tsx:609`).
- Copy singkat dan jujur; tanpa klaim berlebihan di modal/leaderboard.
- Ikon lucide konsisten 16/20px.

### 8.5 Interaksi ringan
- Skeleton shimmer CSS (bukan library) untuk kartu, detail, komentar, leaderboard.
- Carousel/rail dengan `scroll-snap` native + tombol panah desktop.
- Hover kartu: `translateY(-2px)` + shadow halus, 150-200ms, hormati `prefers-reduced-motion`.
- View Transitions untuk navigasi detail → player bila didukung; fallback tanpa animasi.
- Optimasi gambar tetap: lazy + async + `fetchPriority="high"` untuk poster hero.

---

## 9. Temuan audit (backlog perbaikan)

### 9.1 Bug fungsional
| File:baris | Masalah | Perbaikan |
|---|---|---|
| `features/player/PlayerPage.tsx:117-212` | deps effect kurang `profile`/`animeTitle` → stale closure | refs/deps benar + AbortController |
| `PlayerPage.tsx:313-335` | error komentar ditelan; teks terhapus meski gagal | state error/loading, cek hasil insert |
| `PlayerPage.tsx:208` | komentar tidak reload saat login | ikutkan status auth di deps |
| `PlayerPage.tsx:229` | timeout toast tidak dibersihkan saat unmount | simpan & clear timer |
| `PlayerPage.tsx:256-301` | race ganti server beruntun | guard re-entry/AbortController |
| `PlayerPage.tsx:109,124,431` | overlay loading tidak reset saat server berganti | reset saat `embedSrc` berubah |
| `PlayerPage.tsx:339-375` | shortcut `s` memakai server usang | deps lengkap |
| `PlayerPage.tsx:175-182` | detail di-fetch dua kali | pakai Query cache |
| `PlayerPage.tsx:722-728` | spoiler hanya blur CSS | tetap blur + label jelas; teks plain text |
| `HomePage.tsx:100` | setState setelah unmount | guard/abort |
| `HomePage.tsx:112-128` | efek backfill loop karena storage event | dedupe/flag |
| `HomePage.tsx:180-186` | status watchlist hero tertukar | key per hero |
| `HomePage.tsx:188-194` | `heroIndex` tidak di-clamp | clamp saat data berubah |
| `DetailPage.tsx:133-164` | tanpa try/catch | toast error |
| `DetailPage.tsx:215-218` | asumsi urutan episode | urutkan eksplisit |
| `LeaderboardPage.tsx:27-28,167` | tanpa catch/loading | Query + skeleton + error state |
| `LeaderboardPage.tsx:37,112,157` | `NaN` bila field kosong | default 0 |
| `ProfilePage.tsx:52-58,126-129` | tanpa error/cancel/confirm | tangani semua |
| `ProfilePage.tsx:240-255` | kartu `div onClick` | jadikan `<button>`/link |
| `SearchPage.tsx:25-60` | refetch katalog duplikat | Query key sama dengan Home |
| `AnimeCard.tsx:23-32` | promise poster tak bisa cancel | abort/guard |
| `services/anime/http.ts:5` | `animeMetaCache` tidak pernah ditulis | hapus |
| `services/anime/assets.ts:4` | cache poster tanpa batas | batasi (mis. 200 entri) |
| `services/anime/parse.ts:31-38` | paksa `http:`→`https:` | hanya bila host mendukung; jangan rusak URL |
| `services/anime/episode.ts:50-81` | resolve 8 server sekuensial | paralel terbatas |
| `AuthModal.tsx` | tanpa Escape/focus trap | dialog aksesibel |
| `Navbar.tsx:176-180` | avatar tanpa fallback error | `onError` preset |

### 9.2 Kode mati / duplikat
- `src/services/anime/history.ts` = duplikat `localHistory.ts` (tidak dipakai) → hapus.
- Import tak terpakai: `LeaderboardPage.tsx:2-20`, `ProfilePage.tsx:5,9`, `LeaderboardPage` (`supabase`).
- `src/lib/supabase.ts`, `src/services/userService.ts` → diganti.
- Folder `supabase/`, `functions/`, `dist/`, `tsconfig.tsbuildinfo`, `.env.local` → dihapus/diabaikan.

### 9.3 Perilaku yang berubah (disengaja)
- Google OAuth dihapus (auth D1 hanya email+password).
- Upload file avatar dihapus sampai R2 aktif (preset + URL saja).
- Reset password via email ditunda (belum ada layanan email).
- Supabase data tidak dimigrasikan.

### 9.4 Aksesibilitas
- Kartu watchlist keyboard-accessible.
- Modal fokus terperangkap, Escape menutup.
- `aria-label`, focus-visible ring dari token accent.
- Kontras teks minimal WCAG AA.

---

## 10. Konfigurasi Cloudflare

`wrangler.toml` (target):
```toml
name = "streaming-anime"
main = "worker/index.ts"
compatibility_date = "2026-12-21"

[assets]
directory = "./dist"
binding = "ASSETS"
not_found_handling = "single-page-application"
run_worker_first = ["/api/*"]

[[d1_databases]]
binding = "DB"
database_name = "snyderstream-db"
database_id = "<diisi setelah dibuat via MCP>"
```

- Tidak ada `_redirects` (sudah dicek).
- Worker `streaming-anime` sudah ada di akun, tanpa binding D1.
- D1 saat ini: 0 database.
- R2: **tidak aktif** (API 403 "Please enable R2 through the Cloudflare Dashboard") → avatar upload ditunda; abstraksi storage `worker/lib/storage.ts` disiapkan.
- Deploy final hanya setelah konfirmasi user; lewat MCP (`workers_assets_upload_createSession` + upload worker) atau `wrangler deploy` jika token tersedia.
- MCP Cloudflare tersedia di sesi ini; shell tidak punya `CLOUDFLARE_API_TOKEN`.

Scripts npm target:
```json
{
  "dev": "vite",
  "dev:worker": "wrangler dev --port 8787",
  "build": "tsc -b && vite build",
  "db:generate": "drizzle-kit generate",
  "lint": "biome check .",
  "format": "biome format --write .",
  "test": "vitest run",
  "test:e2e": "playwright test",
  "deploy": "npm run build && wrangler deploy"
}
```
Dev lokal: dua terminal (`dev` + `dev:worker`), vite mem-proxy `/api` → `127.0.0.1:8787`.

---

## 11. Dependensi target

Tambah: `@tanstack/react-router`, `@tanstack/react-query`, `hono`, `drizzle-orm`, `zod`.

Dev: `drizzle-kit`, `wrangler`, `@cloudflare/workers-types`, `@biomejs/biome`, `playwright`, `vitest`.

Hapus: `@supabase/supabase-js`.

Tetap: `react`, `react-dom`, `lucide-react`, `tailwindcss`, `postcss`, `autoprefixer`, `vite`, `@vitejs/plugin-react`, `typescript`, `@types/*`.

Versi terbaru per 21 Des 2026 (cek ulang saat implementasi): TanStack Router 1.171.0, Hono 5.0.4, Drizzle 0.45.4, Zod 4.6.7, Biome 2.6.11.
**Wajib**: sebelum menulis kode, cek API terbaru lewat Context7 atau file `.d.ts` terpasang (Hono 5, Zod 4, Biome 2, TanStack Router 1).

---

## 12. Checklist fase implementasi

### Fase 1 - Fondasi tooling
- [x] Hapus `@supabase/supabase-js`, `src/lib/supabase.ts`, `src/services/userService.ts`, folder `supabase/`, `functions/`, `dist/`, `.env.local`, `tsconfig.tsbuildinfo`. (Frontend masih mengimpor modul yang dihapus → build frontend sementara error sampai Fase 5, sesuai rencana.)
- [x] Pasang dependensi target (npm): hono 5.0.4, zod 4.6.7, drizzle-orm 0.45.4, drizzle-kit, wrangler 4, @cloudflare/workers-types, @biomejs/biome 2.6.11, vitest, @types/node.
- [x] Konfigurasi Biome (`biome.json`); `tsconfig.json` (frontend), `tsconfig.worker.json` (worker + shared), `tsconfig.test.json` (tests).
- [x] Tulis ulang `.env.example` & `README.md`.
- [x] `git` tidak ada di folder ini - jangan inisialisasi repo tanpa persetujuan (tidak diinisialisasi).
- **Selesai bila**: `npm install` bersih, `biome check` jalan, tidak ada sisa referensi Supabase.
  - Catatan: `biome check worker shared tests` → 0 error. Referensi Supabase hanya tersisa di `src/` (ditangani Fase 5/6).

### Fase 2 - Backend Worker + D1
- [x] Buat D1 `snyderstream-db` via MCP (`dc58d057-bceb-46c5-a99a-43e06ed98b6a`), isi `database_id` di `wrangler.toml`.
- [x] `worker/index.ts` (Hono + assets fallback), `worker/db/schema.ts` (10 tabel), `worker/db/client.ts`.
- [x] Generate (`worker/db/migrations/0000_init.sql`) & terapkan migrasi via MCP `d1_query` (tercatat di `d1_migrations`).
- [x] `shared/schemas.ts` (Zod) dipakai worker + frontend.
- **Selesai bila**: `/api/health` 200 di `wrangler dev`, migrasi tercatat di D1.
  - Catatan: `/api/health` 200 terverifikasi lewat harness uji Hono (`tests/api.test.ts`); `wrangler dev` TIDAK bisa dijalankan di mesin ini karena `workerd` crash saat startup (access violation, stack overflow; juga terjadi dengan wrangler 3 & workerd 2025-07-18, jadi bukan versi). Migrasi tercatat di D1 via MCP.

### Fase 3 - Auth
- [x] `worker/lib/password.ts` (PBKDF2 100k), `worker/lib/session.ts`, middleware `requireAuth` & `validateOrigin`.
- [x] Register/login/logout/me + rate limit `auth_attempts`.
- [ ] Uji di `wrangler dev` (bukan hanya Node) dan ukur CPU PBKDF2. → Terblokir `workerd` crash; PBKDF2 100.000 iterasi diuji di Node (~90ms per hash+verify dalam test) tanpa masalah.
- **Selesai bila**: alur daftar/login/logout/me lulus di dev; cookie HttpOnly; origin salah ditolak 403.
  - Lulus di harness uji (D1 shim `node:sqlite`): cookie `HttpOnly; SameSite=Lax`, `Secure` hanya https; origin salah/hilang → 403; login salah 401 + pesan generik; rate limit login → 429 setelah 10 percobaan.

### Fase 4 - API data
- [x] Profil, watchlist, riwayat, custom list, XP claim (streak WIB), komentar, leaderboard.
- [x] Response publik leaderboard minimal (`rank, username, avatar_url, xp, weekly_xp, level`).
- **Selesai bila**: setiap endpoint diuji dengan sesi valid & tanpa sesi (401/403 sesuai), XP tidak bisa diklaim dua kali.
  - Lulus di `tests/api.test.ts`: tanpa sesi → 401, origin salah → 403, klaim XP kedua → `{claimed:false}`.


### Fase 5 - Frontend data layer
- [x] `src/lib/api.ts` (fetch envelope), `src/features/auth/AuthProvider.tsx`, query keys, `QueryClient`.
- [x] Ganti semua pemakaian Supabase di `App`, `AuthModal`, `ProfilePage`, `PlayerPage`, `LeaderboardPage`.
- **Selesai bila**: tidak ada import Supabase; `tsc` lulus.
  - Selesai: `npx tsc --noEmit` 0 error, `npm run build` sukses, `npx vitest run` 45/45 lulus. Grep `apiv2|supabase|/api/img` di `src/` dan konfigurasi aktif kosong. Router TanStack (semua URL lama + `/privacy` + `/terms` + NotFound) ikut dipasang.

### Fase 6 - Router + UI overhaul
- [x] TanStack Router dengan semua URL lama + `/privacy` + `/terms` + NotFound (sudah terpasang di Fase 5; ditambah `defaultViewTransition`).
- [x] Tema gelap default ala Netflix + toggle light (localStorage) + player gelap.
- [x] Navbar baru tanpa ikon `</>` (transparan→solid saat scroll); footer ringkas dengan link API hanya di footer.
- [x] Restyle seluruh halaman (Home hero full-bleed, Continue Watching 16:9, Top 10 ranking hollow, Detail, Jadwal, Search, Watchlist/Profil, Leaderboard, Player theater, Legal, 404); hapus ornamen slop; skeleton shimmer, rail carousel dengan panah, hover CSS-only.
- [x] Tulis ulang `src/index.css` bersih: tanpa `main h2::before`, tanpa `.btn-primary !important`/shadow keras, tanpa glassmorphism berlapis (`panel`, `glass-bar`, `panel-float`).
- [x] Sebagian backlog bug bagian 9 diperbaiki (player stale-deps & shortcut, modal auth focus trap, `normalizeMediaUrl` http→https selektif, hapus `anime/history.ts` duplikat, kontrol-char regex, dsb).
- **Selesai bila**: setiap rute render di 320/390/768/1280/1440, tanpa overflow horizontal, 0 error console.
  - Terverifikasi statis: `tsc` 0 error, `npm run build` sukses, `biome check src` 0 error/0 warning, `vitest run` 45/45. Pemeriksaan visual per-viewport (Playwright) belum dijalankan di sesi ini.

### Fase 7 - Konfigurasi Worker assets
- [x] `run_worker_first = ["/api/*"]`, SPA fallback, JSON 404 untuk `/api/*` tak dikenal.
- [x] Hapus dev proxy lama; proxy dev `/api` → `127.0.0.1:8787`.
- [x] Pastikan semua upstream `https://api.adamsnyder.my.id`.
- **Selesai bila**: `/api/unknown` JSON 404, `/anime/detail/x` SPA, aset statis 200.
  - Selesai: `wrangler.toml` sudah memakai `[assets] directory="./dist"`, `binding="ASSETS"`, `not_found_handling="single-page-application"`, `run_worker_first=["/api/*"]` (validasi skema Wrangler v4), tanpa `_redirects` di `public/`/`dist/`. `tests/routing.test.ts` (34 tes) membuktikan `/api/*` tak dikenal → JSON 404 (tanpa menyentuh ASSETS), path SPA (semua rute lama + `/privacy`, `/terms`, `/halaman-ngawur`, aset) → ASSETS, dan binding opsional absen aman. Middleware auth sub-router diubah dari `use('*')` ke path terdaftar agar path tak dikenal tidak jadi 401.

### Fase 8 - Testing
- [x] Vitest: level/streak/validasi Zod/URL avatar/rate limit.
- [x] `tsc -b`, `vite build`, `biome check`.
- [x] Playwright: semua rute, daftar/login/logout, klaim XP, komentar, watchlist, leaderboard, 404, privacy/terms, mobile viewport.
- [x] Report hasil apa adanya bila environment menghalangi.
  - Selesai: `npx tsc --noEmit`, `tsc -p tsconfig.worker.json`, `tsc -p tsconfig.test.json` 0 error; `biome check src worker shared tests` 0 error/0 warning; `vitest run` 79/79 lulus (5 file); `npm run build` sukses.
  - E2E Playwright (Chromium lokal cache ms-playwright, `vite preview` hasil build): 31/31 lulus. Tercakup: 17 rute (9 URL lama + `/privacy`, `/terms`, `/halaman-ngawur`) tanpa redirect paksa/crash dan 0 console error/0 pageerror; responsif 320/390/768/1280/1440 px tanpa overflow horizontal pada 5 halaman; toggle tema `snyder:theme` persist setelah reload; header bersih dari `</>`/link API, footer punya link API; AuthModal (buka, focus trap, Escape, validasi kosong, password salah), login/logout, baris "Lanjut Nonton"; Player (teater, drawer episode, komentar anti-XSS sebagai teks biasa, spoiler blur lalu reveal).
  - Bug diperbaiki saat E2E: animasi `hero-fade` (`scale(1.02)`) memperlebar dokumen 1–2% di semua viewport → kini fade saja.
  - Live smoke read-only ke `https://api.adamsnyder.my.id/api/stream/providers`: HTTP 200, `Access-Control-Allow-Origin: *`, envelope `ok:true` + daftar provider valid, dan fetch dari origin browser SPA berhasil.
  - Keterbatasan environment: `wrangler dev`/`workerd` crash di mesin Windows ini, jadi backend diuji lewat Vitest + D1 shim (`node:sqlite`) + Hono asli, frontend lewat `vite preview`. Pemeriksaan screenshot visual manual belum dilakukan (assertion otomatis saja).


### Fase 9 - Deploy (setelah konfirmasi user)
- [x] Verifikasi D1 produksi + migrasi.
- [ ] Upload worker + assets via MCP (atau `wrangler deploy`).
- [ ] Ukur PBKDF2 di Worker produksi; turunkan iterasi hanya jika perlu, lalu laporkan.
- [ ] Smoke test `stream.adamsnyder.my.id` dan `/api/health`.
  - D1 `snyderstream-db` (`dc58d057-...`): 13 objek = 10 tabel aplikasi + `d1_migrations` + `_cf_KV` + `sqlite_sequence`; `0000_init.sql` tercatat di `d1_migrations`; semua tabel kosong (0 user/sesi/komentar/klaim).
  - Worker `streaming-anime` saat ini: tanpa binding apa pun (tanpa D1/ASSETS), custom domain `stream.adamsnyder.my.id` aktif, deployment lama menyajikan HTML SPA di `/api/health`.
  - Deploy via MCP BELUM dilakukan: `workers_assets_upload_create` memakai kredensial MCP, bukan JWT sesi upload assets, jadi upload `./dist` gagal 401. Jalankan `npx wrangler deploy` (butuh `wrangler login`/`CLOUDFLARE_API_TOKEN`) dari folder proyek.

---

## 13. Risiko & catatan terbuka

1. **CPU PBKDF2**: 100.000 iterasi bisa melewati batas CPU Workers Free; diukur di Worker sungguhan (bukan hanya `wrangler dev`), fallback 50.000 dilaporkan ke user.
2. **R2 tidak aktif**: upload avatar tertunda; perlu aktivasi manual di dashboard Cloudflare.
3. **Tanpa token di shell**: deploy bergantung pada MCP Cloudflare dan konfirmasi user.
4. **Tanpa email**: reset password & verifikasi email ditunda.
5. **Playwright**: browser perlu diunduh (`npx playwright install chromium`); jika jaringan/lingkungan menghalangi, laporkan dan lakukan verifikasi alternatif jujur.
6. **TanStack Router versi 1**: API bisa berubah antar minor; cek `.d.ts` terpasang/Context7.
7. **D1 Next/limit**: rate limit dan sesi menulis ke D1; sliding expiry hemat write (< 15 hari).
8. **Tanpa repo git** di folder proyek; perubahan hanya lokal sampai user memutuskan push.
9. **Data Supabase lama tidak dimigrasikan** (keputusan user).

---

## 14. Definisi selesai (DoD)

- Tidak ada dependensi/konfigurasi Supabase tersisa.
- API `/api/*` berjalan di Worker dengan D1; auth aman (cookie HttpOnly, origin check, rate limit).
- Semua URL lama berfungsi; `/privacy`, `/terms`, 404 tersedia.
- Tema Netflix-inspired gelap default + light toggle; player gelap.
- Ikon `</>` hilang dari header; link API ada di footer.
- Backlog bug bagian 9 ditutup atau didokumentasikan dengan alasan.
- `tsc`, build, Biome, Vitest, dan Playwright e2e lulus (atau keterbatasan dilaporkan jujur).
- Deploy produksi dilakukan hanya setelah konfirmasi user.
