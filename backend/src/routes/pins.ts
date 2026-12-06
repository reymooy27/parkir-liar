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
    include: {
      author: { select: { username: true } },
      comments: {
        where: { hiddenAt: null },
        orderBy: { createdAt: 'asc' },
        take: 100,
        include: { author: { select: { username: true } } },
      },
    },
  });
  if (!pin || pin.hiddenAt) throw new AppError(404, 'Laporan tidak ditemukan', 'NOT_FOUND');
  const userId = c.get('user')?.id;
  const [likeCount, likedByMe, comments] = await Promise.all([
    prisma.like.count({ where: { targetType: 'pin', targetId: pin.id } }),
    userId
      ? prisma.like
          .findUnique({ where: { userId_targetType_targetId: { userId, targetType: 'pin', targetId: pin.id } } })
          .then((l) => l !== null)
      : Promise.resolve(false),
    Promise.all(
      pin.comments.map(async (comment) => {
        const [cLikeCount, cLikedByMe] = await Promise.all([
          prisma.like.count({ where: { targetType: 'comment', targetId: comment.id } }),
          userId
            ? prisma.like
                .findUnique({
                  where: { userId_targetType_targetId: { userId, targetType: 'comment', targetId: comment.id } },
                })
                .then((l) => l !== null)
            : Promise.resolve(false),
        ]);
        return { ...comment, likeCount: cLikeCount, likedByMe: cLikedByMe };
      }),
    ),
  ]);
  return c.json({ ...pin, comments, likeCount, likedByMe });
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
