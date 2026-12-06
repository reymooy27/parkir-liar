import type { MiddlewareHandler } from 'hono';
import { getCookie } from 'hono/cookie';
import type { AppEnv, AuthUser } from '../config/env';
import { getEnv } from '../config/env';
import { verifyJwt } from '../utils/jwt';
import { AppError } from './errorHandler';

export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const token = getCookie(c, 'token');
  if (!token) throw new AppError(401, 'Login wajib', 'UNAUTHORIZED');
  const payload = await verifyJwt(token, getEnv().JWT_SECRET);
  if (!payload || typeof payload.sub !== 'string') throw new AppError(401, 'Sesi tidak valid', 'UNAUTHORIZED');
  c.set('user', { id: payload.sub, username: String(payload.username ?? '') });
  await next();
};

export function currentUser(c: { get: (k: 'user') => AuthUser }): AuthUser {
  return c.get('user');
}

/** Set user bila token valid; kalau tidak, lanjut tanpa user (tidak error). */
export const optionalAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const token = getCookie(c, 'token');
  if (token) {
    const payload = await verifyJwt(token, getEnv().JWT_SECRET);
    if (payload && typeof payload.sub === 'string') {
      c.set('user', { id: payload.sub, username: String(payload.username ?? '') });
    }
  }
  await next();
};
