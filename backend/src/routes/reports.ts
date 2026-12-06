import { Hono, type MiddlewareHandler } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../config/env';
import { getEnv } from '../config/env';
import { prisma } from '../utils/prisma';
import { requireAuth, currentUser } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

export const reportRoutes = new Hono<AppEnv>();

const AUTO_HIDE_THRESHOLD = 3;

const adminGuard: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!getEnv().ADMIN_TOKEN || c.req.header('x-admin-token') !== getEnv().ADMIN_TOKEN) {
    throw new AppError(403, 'Akses ditolak', 'FORBIDDEN');
  }
  await next();
};

const body = z.object({
  targetType: z.enum(['pin', 'comment']),
  targetId: z.string().min(1),
  reason: z.string().max(200).optional(),
});

async function autoHideIfNeeded(targetType: 'pin' | 'comment', targetId: string) {
  const count = await prisma.report.count({ where: { targetType, targetId } });
  if (count < AUTO_HIDE_THRESHOLD) return false;
  const data = { hiddenAt: new Date() };
  if (targetType === 'pin') await prisma.pin.update({ where: { id: targetId }, data });
  else await prisma.comment.update({ where: { id: targetId }, data });
  return true;
}

reportRoutes.post('/', requireAuth, async (c) => {
  const { targetType, targetId, reason } = body.parse(await c.req.json());
  try {
    await prisma.report.create({ data: { userId: currentUser(c).id, targetType, targetId, reason } });
  } catch {
    throw new AppError(409, 'Sudah kamu laporkan', 'ALREADY_REPORTED');
  }
  const hidden = await autoHideIfNeeded(targetType, targetId);
  return c.json({ ok: true, hidden }, 201);
});

const adminBody = z.object({
  targetType: z.enum(['pin', 'comment']),
  targetId: z.string().min(1),
  hidden: z.boolean(),
});

reportRoutes.post('/admin/hide', adminGuard, async (c) => {
  const { targetType, targetId, hidden } = adminBody.parse(await c.req.json());
  const data = { hiddenAt: hidden ? new Date() : null };
  if (targetType === 'pin') await prisma.pin.update({ where: { id: targetId }, data });
  else await prisma.comment.update({ where: { id: targetId }, data });
  return c.json({ ok: true });
});

reportRoutes.get('/admin/hidden', adminGuard, async (c) => {
  const [pins, comments] = await Promise.all([
    prisma.pin.findMany({ where: { hiddenAt: { not: null } }, orderBy: { hiddenAt: 'desc' }, take: 100 }),
    prisma.comment.findMany({ where: { hiddenAt: { not: null } }, orderBy: { hiddenAt: 'desc' }, take: 100 }),
  ]);
  return c.json({ pins, comments });
});
