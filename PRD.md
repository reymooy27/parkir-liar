# PRD — ParkirLiar

Aplikasi pelaporan parkir liar berbasis peta. User menandai (pinpoint) lokasi parkir liar, lalu user lain bisa berkomentar dan memberi like pada laporan tersebut.

- **Status:** Draft MVP
- **Versi:** 0.2
- **Tanggal:** 2026-12-06
- **Scope wilayah:** **Kota Kupang, NTT saja**

---

## 1. Latar Belakang & Masalah

Parkir liar sulit dilaporkan lewat kanal resmi (lambat, tidak transparan). Tidak ada peta publik yang menunjukkan titik rawan parkir liar dan tidak ada wadah komunitas untuk memvalidasi laporan.

## 2. Tujuan

- Wadah cepat & anonim untuk melaporkan parkir liar lewat peta.
- Data titik parkir liar terkumpul, terlihat, dan bisa divalidasi komunitas (komentar + like).
- MVP ringan, murah, dan deploy-nya single Worker di Cloudflare.

### Non-Goals (MVP)

- Bukan kanal pelaporan resmi ke instansi.
- Tanpa fitur verifikasi identitas / KTP.
- Tanpa push notification, tanpa ranking/leaderboard, tanpa dashboard analitik.
- Tanpa mobile app native (mobile = web responsif).
- **Tanpa multi-kota.** Peta dikunci ke Kota Kupang.

## 3. Persona

- **Pelapor anonim:** cepat tandai lokasi, tidak mau daftar ribet.
- **Kontributor komunitas:** berkomentar, like, dan report laporan yang salah/abusive.

## 4. Fitur MVP

### 4.1 Autentikasi (anonim)
- Daftar & login **hanya pakai username + password**. Tanpa email, tanpa OAuth.
- Sesi via **JWT** di cookie `httpOnly`, `Secure`, `SameSite=Lax`.
- Baca peta **tanpa login**. Login hanya dibutuhkan untuk: buat pin, komentar, like, report.
- Password di-hash **PBKDF2 (Web Crypto, native Workers)** + salt per user. Tidak menambah dependency hashing ke Workers.

### 4.2 Peta (full-screen, scope Kota Kupang)
- Mapbox GL JS penuh layar (100vw x 100vh), tanpa chrome di sekitar peta.
- **Wilayah dikunci ke Kota Kupang:**
  - Center awal: `[123.6064, -10.1772]`
  - Zoom awal: `12`
  - `maxBounds`: `[[123.45, -10.30], [123.75, -10.08]]` (user tidak bisa geser/zoom keluar area ini)
  - `minZoom: 11`, `maxZoom: 18`
- Interaksi:
  - Klik/tap peta → drop pin sementara → form laporan muncul.
  - Marker pin laporan yang sudah ada → buka panel detail (sheet).
  - Tombol "lokasi saya" (geolocate).
- Token Mapbox disuplai env var (`VITE_MAPBOX_TOKEN`). **Placeholder dulu**, API key diisi user nanti.

### 4.3 Pin & Clustering
Mengikuti pola render **GeoAware** (`/project/geoaware`): satu GeoJSON source + layer Mapbox yang di-`setData` saat data berubah (lihat §13). Ditambah **clustering bawaan Mapbox** karena pin akan menumpuk di area padat.

- **Source** `pins`: `{ type: "geojson", data: FeatureCollection, cluster: true, clusterMaxZoom: 16, clusterRadius: 50 }`
- **Layer:**
  1. `clusters` — circle, ukuran/step by `point_count`.
  2. `cluster-count` — symbol angka `point_count_abbreviated`.
  3. `unclustered-point` — circle pin tunggal.
- **Interaksi:**
  - Klik `clusters` → `getClusterExpansionZoom` → `easeTo` zoom ke cluster.
  - Klik `unclustered-point` → buka panel detail pin.
  - Hover → cursor pointer.
- **Refresh data:** fetch pin by **bbox viewport** saat `moveend`/`idle`, lalu `(getSource("pins") as GeoJSONSource).setData(geojson)`. Batasi jumlah (mis. max 500), exclude `hiddenAt != null`.

### 4.4 Laporan Parkir Liar (Pin)
- Field: lokasi (lat/lng), foto bukti (**wajib**), deskripsi opsional (max 280 char), alamat opsional (auto reverse-geocode Mapbox, bisa ditimpa manual).
- Foto: **Supabase Storage**, max 5 MB, format image (jpg/png/webp). Upload langsung via Worker (`POST /api/files`) → Supabase Storage.
- **Dedupe**: tolak pin baru jika ada pin lain < 30 m (haversine) → `409 DUPLICATE_NEARBY`.
- Satu pin = satu laporan.

### 4.5 Komentar
- Komentar pada pin: teks max 500 char. Login wajib. Tampilkan username + waktu relatif.
- Komentar bisa di-like dan di-report.

### 4.6 Like
- Like pada pin dan pada komentar. Satu user maksimal satu like per target (toggle). Dedup lewat unique constraint `(userId, targetType, targetId)`.

### 4.7 Moderasi (Report + Hide)
- Tombol "Report" pada pin & komentar. Satu user satu report per target.
- **Auto-hide:** target disembunyikan otomatis setelah **3 report** dari user berbeda. Soft-hide (`hiddenAt`), data tetap ada.
- **Admin hide/unhide manual:** endpoint admin dilindungi `ADMIN_TOKEN` (header) + **panel admin di UI** (input token, daftar target tersembunyi, tombol Tampilkan).
- Target yang hidden tidak muncul di peta/daftar komentar; hanya admin yang bisa lihat.

## 5. Alur User

**Melapor:** buka app → peta full-screen (Kota Kupang) → tap lokasi → form pin → ambil/pilih foto → submit → pin muncul di peta.
**Validasi:** tap pin → panel detail (foto, deskripsi, komentar, jumlah like) → like / komentar / report.
**Auth:** aksi butuh login → modal login/daftar (username + password) → lanjut.

## 6. Tech Stack

| Layer | Pilihan | Catatan |
|---|---|---|
| Frontend | React 18 + Vite + TypeScript | |
| Styling | Tailwind CSS | Sama seperti GeoAware |
| State | Zustand | Sama seperti GeoAware |
| Peta | Mapbox GL JS | |
| Backend | Node.js + Hono (Cloudflare Workers) | |
| ORM | Prisma + `@prisma/adapter-pg` | `driverAdapters` preview |
| Database | Supabase Postgres | |
| Object storage | Supabase Storage (foto) | |
| Deploy | **Single Cloudflare Worker** (static frontend + API) | |
| Auth | Username + password, JWT httpOnly cookie | |

## 7. Arsitektur

Mengadopsi pola GeoAware (single Worker):

- **Satu Worker**: `assets` binding menyajikan build statis Vite; Hono menangani `/api/*`.
  - `run_worker_first: ["/api/*", "/health"]` agar API tidak jatuh ke SPA fallback.
  - `not_found_handling: "single-page-application"` untuk routing SPA.
- **`compatibility_flags: ["nodejs_compat"]`** (wajib untuk Prisma/pg di Workers).
- Entry `index.ts` memanggil `initEnv(c.env)` sebelum request (pola GeoAware: env singleton `getEnv/initEnv`).
- Hono app: `/api/auth/*`, `/api/pins/*`, `/api/pins/:id/comments`, `/api/likes`, `/api/reports`.
- Middleware mengikuti GeoAware: `secureHeaders`, `cors`, `logger`, `rateLimiter` pada `/api/*`, `errorHandler`.

### 7.1 Koneksi Prisma ke Supabase (WAJIB diperhatikan)
- Gunakan **driver adapter**: `new PrismaPg({ connectionString: env.DATABASE_URL })`, `previewFeatures = ["driverAdapters"]`.
- `DATABASE_URL` = **Supabase pooler, transaction mode (port 6543, `pgbouncer=true`)** untuk runtime Worker. **Jangan** pakai `prisma://`/Accelerate URL pada driver adapter.
- `DIRECT_URL` = koneksi langsung (port 5432) khusus `prisma migrate` (dijalankan lokal/CI, bukan di Worker).
- Opsional (pola GeoAware): binding **Hyperdrive** untuk pooling. Jika Hyperdrive tak dipakai, cukup `DATABASE_URL` pooler.

## 8. Data Model (Prisma sketch)

> GeoAware pakai PostGIS. ParkirLiar cukup **Float lat/lng** (pin = point, filter bbox via `WHERE lat BETWEEN ... AND lng BETWEEN ...`). PostGIS ditunda sampai butuh query spasial.

```prisma
model User {
  id           String   @id @default(cuid())
  username     String   @unique
  passwordHash String
  createdAt    DateTime @default(now())
  pins         Pin[]
  comments     Comment[]
  likes        Like[]
  reports      Report[]
}

model Pin {
  id          String    @id @default(cuid())
  lat         Float
  lng         Float
  description String?
  address     String?
  photoKey    String
  authorId    String
  author      User      @relation(fields: [authorId], references: [id])
  hiddenAt    DateTime?
  createdAt   DateTime  @default(now())
  comments    Comment[]
  reports     Report[]
  likes       Like[]

  @@index([lat, lng])
}

model Comment {
  id        String    @id @default(cuid())
  pinId     String
  pin       Pin       @relation(fields: [pinId], references: [id])
  authorId  String
  author    User      @relation(fields: [authorId], references: [id])
  body      String
  hiddenAt  DateTime?
  createdAt DateTime  @default(now())
  reports   Report[]
  likes     Like[]
}

model Like {
  id         String   @id @default(cuid())
  userId     String
  user       User     @relation(fields: [userId], references: [id])
  targetType String   // "pin" | "comment"
  targetId   String
  createdAt  DateTime @default(now())
  @@unique([userId, targetType, targetId])
}

model Report {
  id         String   @id @default(cuid())
  userId     String
  user       User     @relation(fields: [userId], references: [id])
  targetType String   // "pin" | "comment"
  targetId   String
  reason     String?
  createdAt  DateTime @default(now())
  @@unique([userId, targetType, targetId])
}
```

## 9. API (sketch)

| Method | Path | Auth | Fungsi |
|---|---|---|---|
| POST | `/api/auth/register` | – | username + password |
| POST | `/api/auth/login` | – | set cookie JWT |
| POST | `/api/auth/logout` | ✅ | clear cookie |
| GET | `/api/auth/me` | ✅ | current user |
| GET | `/api/pins?bbox=w,s,e,n` | – | pin di viewport (exclude hidden, max 500) |
| POST | `/api/pins` | ✅ | buat pin (+ `photoKey`) |
| GET | `/api/pins/:id` | – | detail pin + komentar |
| POST | `/api/files` | ✅ | upload foto → Supabase Storage (langsung, max 5MB) |
| GET | `/api/files/:key` | – | ambil foto dari Supabase Storage |
| POST | `/api/pins/:id/comments` | ✅ | tambah komentar |
| POST | `/api/likes` | ✅ | toggle like (targetType, targetId) |
| POST | `/api/reports` | ✅ | report (targetType, targetId, reason?) |
| POST | `/api/reports/admin/hide` | admin | hide/unhide target |
| GET | `/api/reports/admin/hidden` | admin | daftar pin & komentar tersembunyi |

## 10. Non-Fungsional

- **Responsif**: peta full-screen, panel detail jadi bottom-sheet di mobile.
- **Rate limit**: batas sederhana pada `/auth/*`, `POST /pins`, `POST /comments` (pola `rateLimiter` GeoAware; per-isolate, untuk ketat tambah WAF rule).
- **Security**: validasi input di boundary (username charset/length, ukuran & MIME foto, panjang teks), cookie httpOnly, CSRF mitigasi via `SameSite=Lax` + origin check.
- **Biaya**: Workers + Supabase free tier cukup untuk MVP.

## 11. Milestones

1. **Scaffold**: Vite + React + Hono single Worker, `wrangler.jsonc` (`nodejs_compat` + assets binding + `run_worker_first`), Prisma schema + migrate ke Supabase.
2. **Auth**: register/login/logout, cookie JWT, `me`.
3. **Map**: Mapbox full-screen, **terkunci ke Kota Kupang** (maxBounds/zoom), drop pin, marker + clustering.
4. **Pin + foto**: upload foto ke Supabase Storage, create pin, panel detail.
5. **Komentar + like**.
6. **Moderasi**: report, auto-hide, admin hide.
7. **Polish**: rate limit, responsif, deploy produksi.

## 12. Keputusan (dulu Open Questions)

- Nama produk: **ParkirLiar** (sementara).
- Alamat: auto reverse-geocode Mapbox + bisa diisi manual (tanpa biaya tambahan di luar quota Mapbox).
- Auto-hide threshold: **3 report** dari user berbeda, + panel admin untuk unhide.
- Dedupe: **aktif**, radius 30 m.
- Map style default: `streets-v12`.

## 13. Referensi Implementasi — GeoAware (`/project/geoaware`)

Pola yang **langsung dipakai ulang** (stack identik: React+Vite+Mapbox / Hono Worker + Prisma + Supabase):

- **Worker single-deploy**: `backend/wrangler.jsonc` → `assets` + `run_worker_first: ["/api/*", "/health"]`, `compatibility_flags: ["nodejs_compat"]`.
- **Env singleton**: `backend/src/config/env.ts` (`initEnv`/`getEnv`) + `initEnv(c.env)` di `backend/src/index.ts`.
- **Struktur Hono**: `backend/src/routes/index.ts` (route modular per domain), middleware `errorHandler` + `rateLimiter`.
- **Prisma**: `previewFeatures = ["driverAdapters"]` + `@prisma/adapter-pg`; `datasource` punya `url` + `directUrl`.
- **Map render**: `frontend/src/components/Map/MapContainer.tsx` — buat `Map`, `addSource(geojson)` + `addLayer`, update via `setData`, klik fitur → popup/sheet, guard `getLayer/getSource` (helper `removeLayer`/`removeSourceSafe`).
  - ParkirLiar menambah `cluster: true` + layer `clusters`/`cluster-count` di atas pola ini.

> Catatan: GeoAware **belum** memakai clustering — pin-nya layer circle/line individual. ParkirLiar menambahkan clustering karena distribusi pin poin yang padat.
