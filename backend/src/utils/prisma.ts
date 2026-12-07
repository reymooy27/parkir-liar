import { AsyncLocalStorage } from 'node:async_hooks';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { getEnv } from '../config/env';

const als = new AsyncLocalStorage<PrismaClient>();

/** Worker tak boleh pakai socket lintas request → client baru per request, lalu diputus. */
export async function withPrisma<T>(
  executionCtx: { waitUntil(promise: Promise<unknown>): void },
  fn: () => Promise<T>,
): Promise<T> {
  const client = new PrismaClient({
    adapter: new PrismaPg({ connectionString: getEnv().DATABASE_URL }),
  });
  try {
    return await als.run(client, fn);
  } finally {
    executionCtx.waitUntil(client.$disconnect());
  }
}

export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = als.getStore();
    if (!client) throw new Error('PRISMA_OUTSIDE_REQUEST: bungkus handler dengan withPrisma()');
    const value = Reflect.get(client as object, prop);
    return typeof value === 'function' ? value.bind(client) : value;
  },
});