# ParkirLiar

Aplikasi pelaporan parkir liar berbasis peta. User menandai lokasi parkir liar (pin), user lain memberi komentar, like, dan report. Scope wilayah MVP: **Kota Kupang, NTT**.

> Detail produk ada di [`PRD.md`](./PRD.md).

## Fitur

- Peta **full-screen** dikunci ke Kota Kupang (map bounds + zoom).
- **Clustering** pin (Mapbox) — tap cluster untuk zoom, tap pin untuk detail.
- **Lapor** parkir liar: foto bukti (wajib) + deskripsi + alamat (auto reverse-geocode).
- **Komentar**, **like** (pin & komentar), **report**.
- **Moderasi**: auto-hide setelah 3 report + panel admin (unhide).
- **Dedupe** 30 m antar laporan.
- **Auth anonim**: username + password (tanpa email/OAuth), sesi JWT di cookie httpOnly.

## Tech Stack

| Layer | Teknologi |
|---|---|
| Frontend | React 18 + Vite + TypeScript, Tailwind CSS, Zustand, Mapbox GL JS |
| Backend | Node.js + Hono di Cloudflare Worker |
| ORM | Prisma + `@prisma/adapter-pg` (driver adapter) |
| Database | Supabase Postgres |
| Penyimpanan foto | Supabase Storage |
| Deploy | Single Cloudflare Worker (SPA + API) |

## Arsitektur

Satu Cloudflare Worker:
- `assets` binding menyajikan build statis Vite (`frontend/dist`).
- Route `/api/*` ditangani Hono.
- `compatibility_flags: ["nodejs_compat"]` (wajib untuk Prisma/pg).
- Foto di Supabase Storage; query DB via Prisma driver adapter ke Supabase pooler (port 6543).

## Struktur Project

```
parkir-liar/
├── backend/                 # Hono Worker + Prisma
│   ├── src/
│   │   ├── config/env.ts     # env singleton (initEnv/getEnv)
│   │   ├── middleware/       # auth, errorHandler
│   │   ├── routes/           # auth, pins, likes, reports, files
│   │   └── utils/            # prisma, password, jwt, geo
│   ├── prisma/schema.prisma
│   ├── scripts/selfcheck.ts  # self-check (PBKDF2/JWT/haversine)
│   └── wrangler.jsonc
├── frontend/                # React + Vite + Mapbox
│   └── src/
│       ├── components/       # Map, AuthModal, PinForm, PinDetailPanel, AdminPanel
│       └── lib/              # api, store, geocode
└── PRD.md
```

## Setup

Prasyarat: Node.js 20+ dan akun Cloudflare + Supabase + Mapbox.

```bash
npm install
```

### Backend

```bash
cp backend/.dev.vars.example backend/.dev.vars   # isi DATABASE_URL, DIRECT_URL, JWT_SECRET, ADMIN_TOKEN
npm run db:generate
npm run db:push                                   # push schema ke Supabase
```

`DATABASE_URL` = Supabase **transaction pooler** (port 6543, `?pgbouncer=true`).
`DIRECT_URL` = koneksi langsung (port 5432) untuk `prisma db push` / `migrate`.

### Frontend

```bash
cp frontend/.env.example frontend/.env            # isi VITE_MAPBOX_TOKEN
```

### Supabase Storage

Buat bucket `parkir-liar-photos` (private) sekali saja, lalu set secret `SUPABASE_SERVICE_KEY`.

```bash
cd backend
npx wrangler secret put SUPABASE_SERVICE_KEY   # Settings → API → service_role key
```

## Development

```bash
npm run dev            # backend :8787 + frontend :3000 (proxy /api → :8787)
```

## Build & Test

```bash
npm run build                      # frontend build + backend typecheck
npm run test --workspace=backend   # self-check (PBKDF2, JWT, haversine)
cd backend && npx wrangler deploy --dry-run   # cek bundle Worker
```

## Deploy

Otomatis penuh (commit → push → deploy → smoke test) dalam satu perintah:

```bash
npm run ship "feat: deskripsi perubahan"
```

Deploy ulang tanpa perubahan kode: `npm run deploy:cf`.

Prasyarat: `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` di `.env` root, dan secret Worker sudah terpasang. Panduan lengkap, alur manual, dan troubleshooting ada di [`docs/DEPLOY.md`](./docs/DEPLOY.md).

```bash
cd backend
npx wrangler secret put DATABASE_URL   # transaction pooler :6543
npx wrangler secret put JWT_SECRET
npx wrangler secret put ADMIN_TOKEN
npx wrangler secret put SUPABASE_SERVICE_KEY
```

Produksi: https://parkir-liar.gdrrey.workers.dev

## Environment Variables

| Variable | Where | Deskripsi |
|---|---|---|
| `DATABASE_URL` | backend secret | Supabase pooler (port 6543) |
| `DIRECT_URL` | backend (.dev.vars) | Supabase direct (port 5432), untuk migrate |
| `JWT_SECRET` | backend secret | Rahasia tanda tangan JWT (`openssl rand -hex 32`) |
| `ADMIN_TOKEN` | backend secret | Token panel/admin moderasi |
| `VITE_MAPBOX_TOKEN` | frontend `.env` | Mapbox public token |
| `SUPABASE_SERVICE_KEY` | backend secret | service_role key (Storage) |
| `SUPABASE_URL` · `SUPABASE_BUCKET` | backend vars | Supabase project URL · bucket `parkir-liar-photos` |

## API

| Method | Path | Auth | Fungsi |
|---|---|---|---|
| POST | `/api/auth/register` · `/login` · `/logout` | – / ✅ | Auth anonim |
| GET | `/api/auth/me` | ✅ | User aktif |
| GET | `/api/pins?bbox=w,s,e,n` | – | Pin di viewport |
| POST | `/api/pins` | ✅ | Buat pin (dedupe 30 m) |
| GET | `/api/pins/:id` | – | Detail pin + komentar + like |
| POST | `/api/pins/:id/comments` | ✅ | Tambah komentar |
| POST | `/api/files` · GET `/api/files/:key` | ✅ / – | Upload / ambil foto (Supabase Storage) |
| POST | `/api/likes` | ✅ | Toggle like (pin/komentar) |
| POST | `/api/reports` | ✅ | Report (pin/komentar) |
| POST | `/api/reports/admin/hide` | admin | Hide/unhide |
| GET | `/api/reports/admin/hidden` | admin | Daftar tersembunyi |

## Lisensi

MIT.
