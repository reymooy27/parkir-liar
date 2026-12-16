# AGENTS.md

Panduan untuk agent/coding assistant yang bekerja di repo ini. Baca `PRD.md` untuk konteks produk.

## Ringkasan

Aplikasi pelaporan parkir liar berbasis peta, scope **Kota Kupang**. Monorepo npm workspaces: `frontend/` (React + Vite + Mapbox) dan `backend/` (Hono di Cloudflare Worker + Prisma + Supabase Postgres + Supabase Storage). Satu Worker menyajikan SPA + API.

## Perintah Penting

`node`/`npm` mungkin belum ada di PATH — pakai `export PATH="$HOME/.nvm/versions/node/v24.22.3/bin:$PATH"` bila `npm: command not found`.

```bash
npm install                       # root, install semua workspace
npm run dev                       # backend :8787 + frontend :3000
npm run build                     # frontend build + backend tsc --noEmit
npm run test --workspace=backend  # self-check (PBKDF2, JWT, haversine)
npm run db:generate               # prisma generate
npm run db:push                   # push schema (butuh DIRECT_URL)
cd backend && npx wrangler deploy --dry-run   # verifikasi bundle Worker
```

## Arsitektur & File Kunci

- `backend/src/config/env.ts` — env singleton `initEnv`/`getEnv`; dipanggil per-request di `backend/src/index.ts`.
- `backend/src/utils/prisma.ts` — Prisma via `@prisma/adapter-pg` (proxy lazy).
- `backend/src/middleware/auth.ts` — `requireAuth` (selalu ada user) dan `optionalAuth` (user bila token valid).
- `backend/src/routes/*` — route modular: `auth`, `pins`, `likes`, `reports`, `files`. Didaftarkan di `routes/index.ts`.
- `frontend/src/components/Map/MapContainer.tsx` — Mapbox full-screen + clustering (GeoJSON source `pins`).
- `frontend/src/lib/api.ts` — klien API + tipe. `lib/store.ts` — state Zustand. `lib/geocode.ts` — reverse-geocode.
- `backend/wrangler.jsonc` — `nodejs_compat`, assets binding, vars `SUPABASE_URL`/`SUPABASE_BUCKET`.

## Konvensi

- Bahasa UI & pesan error: **Indonesia**. Pesan error API: `{ error, code }`.
- Tanpa komentar di kode kecuali benar-benar perlu; buat kode self-explanatory.
- Layer Prisma `Like`/`Report` **polymorphic** (`targetType` + `targetId`), sengaja tanpa relasi Prisma.
- Frontend memakai alias `@/` → `frontend/src`.
- Validasi input di boundary pakai Zod (backend). Hash password: PBKDF2 Web Crypto; sesi: JWT HS256 cookie httpOnly.

## Invariants

- Peta terbatas pada bounds Kota Kupang (jangan lebarkan tanpa alasan).
- Dedupe pin: tolak < 30 m (`DUPLICATE_NEARBY`).
- Auto-hide target setelah 3 report; admin bisa unhide.
- Foto disimpan di Supabase Storage (bucket `parkir-liar-photos`) via service key, di-proxy lewat `/api/files`.

## Definition of Done

Sebelum menyatakan selesai:
1. `npm run build` hijau (frontend build + backend typecheck).
2. `npm run test --workspace=backend` hijau.
3. `cd backend && npx wrangler deploy --dry-run` sukses (bundle + binding terdeteksi).
4. Tidak ada TODO/stub/`*.skip` yang tertinggal.
