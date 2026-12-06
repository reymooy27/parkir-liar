import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../config/env';
import { prisma } from '../utils/prisma';
import { requireAuth, currentUser } from '../middleware/auth';

export const likeRoutes = new Hono<AppEnv>();

const body = z.object({
  targetType: z.enum(['pin', 'comment']),
  targetId: z.string().min(1),
});

likeRoutes.post('/', requireAuth, async (c) => {
  const { targetType, targetId } = body.parse(await c.req.json());
  const userId = currentUser(c).id;
  const existing = await prisma.like.findUnique({
    where: { userId_targetType_targetId: { userId, targetType, targetId } },
  });
  if (existing) {
    await prisma.like.delete({ where: { id: existing.id } });
  } else {
    await prisma.like.create({ data: { userId, targetType, targetId } });
  }
  const count = await prisma.like.count({ where: { targetType, targetId } });
  return c.json({ liked: !existing, count });
});
