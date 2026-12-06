import { Hono } from 'hono';
import type { AppEnv } from '../config/env';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

export const fileRoutes = new Hono<AppEnv>();

const MAX_BYTES = 5 * 1024 * 1024;

fileRoutes.post('/', requireAuth, async (c) => {
  const contentType = c.req.header('content-type') ?? '';
  if (!contentType.startsWith('image/')) throw new AppError(400, 'Hanya file gambar', 'INVALID_TYPE');
  const buf = await c.req.arrayBuffer();
  if (buf.byteLength === 0) throw new AppError(400, 'File kosong', 'EMPTY_FILE');
  if (buf.byteLength > MAX_BYTES) throw new AppError(413, 'Maks 5MB', 'TOO_LARGE');
  const ext = (contentType.split('/')[1] ?? 'jpg').split(';')[0];
  const key = `pins/${crypto.randomUUID()}.${ext}`;
  await c.env.PHOTOS.put(key, buf, { httpMetadata: { contentType } });
  return c.json({ key }, 201);
});

fileRoutes.get('/:key{.+}', async (c) => {
  const object = await c.env.PHOTOS.get(c.req.param('key'));
  if (!object) throw new AppError(404, 'Foto tidak ditemukan', 'NOT_FOUND');
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('cache-control', 'public, max-age=31536000, immutable');
  return new Response(object.body, { headers });
});
