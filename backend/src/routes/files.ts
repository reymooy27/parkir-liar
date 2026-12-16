import { Hono } from 'hono';
import type { AppEnv } from '../config/env';
import { getEnv } from '../config/env';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

export const fileRoutes = new Hono<AppEnv>();

const MAX_BYTES = 5 * 1024 * 1024;

function objectUrl(key: string): string {
  const { SUPABASE_URL, SUPABASE_BUCKET } = getEnv();
  return `${SUPABASE_URL}/storage/v1/object/${SUPABASE_BUCKET}/${key}`;
}

function authHeaders(): Record<string, string> {
  const { SUPABASE_SERVICE_KEY } = getEnv();
  return { apikey: SUPABASE_SERVICE_KEY, authorization: `Bearer ${SUPABASE_SERVICE_KEY}` };
}

fileRoutes.post('/', requireAuth, async (c) => {
  const contentType = c.req.header('content-type') ?? '';
  if (!contentType.startsWith('image/')) throw new AppError(400, 'Hanya file gambar', 'INVALID_TYPE');
  const buf = await c.req.arrayBuffer();
  if (buf.byteLength === 0) throw new AppError(400, 'File kosong', 'EMPTY_FILE');
  if (buf.byteLength > MAX_BYTES) throw new AppError(413, 'Maks 5MB', 'TOO_LARGE');
  const ext = (contentType.split('/')[1] ?? 'jpg').split(';')[0];
  const key = `pins/${crypto.randomUUID()}.${ext}`;
  const res = await fetch(objectUrl(key), {
    method: 'POST',
    headers: { ...authHeaders(), 'content-type': contentType, 'x-upsert': 'true' },
    body: buf,
  });
  if (!res.ok) throw new AppError(502, 'Gagal upload foto', 'STORAGE_ERROR');
  return c.json({ key }, 201);
});

fileRoutes.get('/:key{.+}', async (c) => {
  const res = await fetch(objectUrl(c.req.param('key')), { headers: authHeaders() });
  if (!res.ok) throw new AppError(404, 'Foto tidak ditemukan', 'NOT_FOUND');
  const headers = new Headers();
  headers.set('content-type', res.headers.get('content-type') ?? 'image/jpeg');
  headers.set('cache-control', 'public, max-age=31536000, immutable');
  return new Response(res.body, { headers });
});
