# Deploy ke Cloudflare

## Alur normal: satu perintah, otomatis

```bash
npm run ship "feat: deskripsi perubahan"
```

`scripts/ship.sh` melakukan berurutan tanpa intervensi: `git add -A` → commit (bila ada perubahan) → `git push origin main` → `bash scripts/deploy.sh` → smoke test. Agent wajib memakai ini setiap feature selesai (lihat `AGENTS.md`).

Bila tidak ada perubahan file, langkah commit dilewati dan push/deploy tetap berjalan — aman dipanggil berulang.

## Deploy ulang tanpa perubahan kode

```bash
npm run deploy:cf
```

Script `scripts/deploy.sh` melakukan: muat `.env` → build frontend → typecheck backend → self-check → `wrangler deploy` → smoke test `GET /api/pins`.

## Prasyarat (sekali saja)

1. **Token Cloudflare** di `./.env` (root repo, sudah di-ignore git):

   ```
   CLOUDFLARE_API_TOKEN=...     # izin: Workers Scripts:Edit, Workers Assets:Edit
   CLOUDFLARE_ACCOUNT_ID=0e5b239364e088809e64619112af4f8b
   ```

   Token asli pengguna ada di `~/.bashrc` sebagai `CF_API_TOKEN`; salin nilainya bila perlu token baru.

2. **Secret Worker produksi** (bukan `.dev.vars`, itu hanya untuk dev lokal):

   ```bash
   cd backend
   npx wrangler secret list        # harus berisi keempat nama di bawah
   npx wrangler secret put DATABASE_URL          # Supabase pooler :6543
   npx wrangler secret put JWT_SECRET            # openssl rand -hex 32
   npx wrangler secret put ADMIN_TOKEN
   npx wrangler secret put SUPABASE_SERVICE_KEY
   ```

3. **Vars non-rahasia** ada di `backend/wrangler.jsonc`: `SUPABASE_URL`, `SUPABASE_BUCKET`, `CORS_ORIGIN`, `NODE_ENV`.

4. **Node di PATH.** Bila `npm: command not found`:

   ```bash
   export PATH="$HOME/.nvm/versions/node/v24.22.3/bin:$PATH"
   ```

   Script memakai path itu sebagai default; override dengan `NODE_BIN=/path/ke/bin npm run deploy:cf`.

## Alur manual (bila script tidak dipakai)

```bash
set -a && . ./.env && set +a
npm run build
npm run test --workspace=backend
npm run deploy
cd backend && npx wrangler deploy --dry-run   # opsional: cek bundle + binding
```

## Verifikasi setelah deploy

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://parkir-liar.gdrrey.workers.dev/
curl -s -o /dev/null -w "%{http_code}\n" https://parkir-liar.gdrrey.workers.dev/api/pins
```

Keduanya harus `200`.

## Fakta deploy

| Item | Nilai |
|---|---|
| Worker name | `parkir-liar` |
| URL produksi | https://parkir-liar.gdrrey.workers.dev |
| Account ID | `0e5b239364e088809e64619112af4f8b` |
| SPA + API | satu Worker (assets binding `ASSETS`, route API `run_worker_first: ["/api/*", "/health"]`) |
| Log runtime | `cd backend && npx wrangler tail` |

## Troubleshooting

| Gejala | Sebab & solusi |
|---|---|
| `You are not authenticated` | `CLOUDFLARE_API_TOKEN` tidak termuat. Jalankan lewat `npm run deploy:cf`, atau `set -a && . ./.env && set +a` dulu. |
| `CLOUDFLARE_API_TOKEN belum diset` | Variabel belum ada di `.env`. Tambahkan (lihat Prasyarat 1). |
| Upload foto gagal `STORAGE_ERROR` | `SUPABASE_SERVICE_KEY` salah/kosong di secret Worker. |
| API 500 saat query DB | `DATABASE_URL` harus pooler port `6543`; `DIRECT_URL` (5432) hanya untuk `db:push`/`migrate`. |
| Halaman 404 setelah refresh | Cek `assets.not_found_handling: "single-page-application"` di `wrangler.jsonc`. |
| Frontend memanggil origin salah | Frontend memakai path relatif `/api`; `CORS_ORIGIN` hanya relevan bila API dipanggil lintas origin. |
| Perlu rollback | `cd backend && npx wrangler rollback` (pilih versi sebelumnya). |
