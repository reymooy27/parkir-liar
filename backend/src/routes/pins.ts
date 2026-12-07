import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../config/env';
import { prisma } from '../utils/prisma';
import { requireAuth, currentUser, optionalAuth } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { distanceMeters } from '../utils/geo';

export const pinRoutes = new Hono<AppEnv>();

const NEARBY_METERS = 30;
const NEARBY_BOX = 0.001;

pinRoutes.get('/', async (c) => {
  const bbox = c.req.query('bbox');
  const where: { hiddenAt: null; lat?: { gte: number; lte: number }; lng?: { gte: number; lte: number } } = { hiddenAt: null };
  if (bbox) {
    const [west, south, east, north] = bbox.split(',').map(Number);
    if ([west, south, east, north].every(Number.isFinite)) {
      where.lng = { gte: west, lte: east };
      where.lat = { gte: south, lte: north };
    }
  }
  const pins = await prisma.pin.findMany({ where, orderBy: { createdAt: 'desc' }, take: 500 });
  return c.json(pins);
});

pinRoutes.get('/:id', optionalAuth, async (c) => {
  const pin = await prisma.pin.findUnique({
    where: { id: c.req.param('id') },
    include: { author: { select: { username: true } } },
  });
  if (!pin || pin.hiddenAt) throw new AppError(404, 'Laporan tidak ditemukan', 'NOT_FOUND');
  const userId = c.get('user')?.id;
  const [likeCount, likedByMe] = await Promise.all([
    prisma.like.count({ where: { targetType: 'pin', targetId: pin.id } }),
    userId
      ? prisma.like
          .findUnique({ where: { userId_targetType_targetId: { userId, targetType: 'pin', targetId: pin.id } } })
          .then((l) => l !== null)
      : Promise.resolve(false),
  ]);
  return c.json({ ...pin, likeCount, likedByMe });
});

pinRoutes.get('/:id/comments', optionalAuth, async (c) => {
  const pinId = c.req.param('id');
  const comments = await prisma.comment.findMany({
    where: { pinId, hiddenAt: null },
    orderBy: { createdAt: 'asc' },
    take: 100,
    include: { author: { select: { username: true } } },
  });
  const userId = c.get('user')?.id;
  const ids = comments.map((comment) => comment.id);
  const [counts, mine] = await Promise.all([
    ids.length
      ? prisma.like.groupBy({
          by: ['targetId'],
          where: { targetType: 'comment', targetId: { in: ids } },
          _count: { _all: true },
        })
      : Promise.resolve([]),
    userId && ids.length
      ? prisma.like.findMany({
          where: { userId, targetType: 'comment', targetId: { in: ids } },
          select: { targetId: true },
        })
      : Promise.resolve([]),
  ]);
  const countByComment = new Map(counts.map((r) => [r.targetId, r._count._all]));
  const likedCommentIds = new Set(mine.map((r) => r.targetId));
  return c.json(
    comments.map((comment) => ({
      ...comment,
      likeCount: countByComment.get(comment.id) ?? 0,
      likedByMe: likedCommentIds.has(comment.id),
    })),
  );
});

const createPin = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  photoKey: z.string().min(1),
  description: z.string().max(280).optional(),
  address: z.string().max(200).optional(),
});

pinRoutes.post('/', requireAuth, async (c) => {
  const data = createPin.parse(await c.req.json());
  const nearby = await prisma.pin.findMany({
    where: {
      hiddenAt: null,
      lat: { gte: data.lat - NEARBY_BOX, lte: data.lat + NEARBY_BOX },
      lng: { gte: data.lng - NEARBY_BOX, lte: data.lng + NEARBY_BOX },
    },
    select: { lat: true, lng: true },
  });
  if (nearby.some((p) => distanceMeters(data.lat, data.lng, p.lat, p.lng) < NEARBY_METERS)) {
    throw new AppError(409, 'Sudah ada laporan parkir liar di titik ini', 'DUPLICATE_NEARBY');
  }
  const pin = await prisma.pin.create({ data: { ...data, authorId: currentUser(c).id } });
  return c.json(pin, 201);
});

pinRoutes.post('/:id/comments', requireAuth, async (c) => {
  const { body } = z.object({ body: z.string().min(1).max(500) }).parse(await c.req.json());
  const pinId = c.req.param('id');
  const pin = await prisma.pin.findUnique({ where: { id: pinId } });
  if (!pin || pin.hiddenAt) throw new AppError(404, 'Laporan tidak ditemukan', 'NOT_FOUND');
  const comment = await prisma.comment.create({ data: { pinId, authorId: currentUser(c).id, body } });
  return c.json(comment, 201);
});
