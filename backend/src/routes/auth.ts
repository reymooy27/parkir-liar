import { Hono } from 'hono';
import { setCookie, deleteCookie } from 'hono/cookie';
import { z } from 'zod';
import type { AppEnv } from '../config/env';
import { getEnv } from '../config/env';
import { prisma } from '../utils/prisma';
import { hashPassword, verifyPassword } from '../utils/password';
import { signJwt } from '../utils/jwt';
import { requireAuth, currentUser } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import type { User } from '@prisma/client';

export const authRoutes = new Hono<AppEnv>();

const credentials = z.object({
  username: z.string().min(3).max(20).regex(/^[a-zA-Z0-9_]+$/, 'Hanya huruf, angka, dan _'),
  password: z.string().min(6).max(100),
});

async function setSession(c: Parameters<typeof setCookie>[0], user: Pick<User, 'id' | 'username'>) {
  const token = await signJwt({ sub: user.id, username: user.username }, getEnv().JWT_SECRET);
  setCookie(c, 'token', token, {
    httpOnly: true,
    secure: new URL(c.req.url).protocol === 'https:',
    sameSite: 'Lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
}

authRoutes.post('/register', async (c) => {
  const { username, password } = credentials.parse(await c.req.json());
  const exists = await prisma.user.findUnique({ where: { username } });
  if (exists) throw new AppError(409, 'Username sudah dipakai', 'USERNAME_TAKEN');
  const user = await prisma.user.create({ data: { username, passwordHash: await hashPassword(password) } });
  await setSession(c, user);
  return c.json({ id: user.id, username: user.username }, 201);
});

authRoutes.post('/login', async (c) => {
  const { username, password } = credentials.parse(await c.req.json());
  const user = await prisma.user.findUnique({ where: { username } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    throw new AppError(401, 'Username atau password salah', 'INVALID_CREDENTIALS');
  }
  await setSession(c, user);
  return c.json({ id: user.id, username: user.username });
});

authRoutes.post('/logout', (c) => {
  deleteCookie(c, 'token', { path: '/' });
  return c.json({ ok: true });
});

authRoutes.get('/me', requireAuth, (c) => c.json(currentUser(c)));
