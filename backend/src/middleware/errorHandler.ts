import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

export function notFound(c: Context) {
  return c.json({ error: 'Not Found' }, 404);
}

export function onError(err: Error, c: Context) {
  if (err instanceof AppError) {
    return c.json({ error: err.message, code: err.code }, err.status as 400);
  }
  if (err instanceof ZodError) {
    return c.json({ error: 'Input tidak valid', code: 'VALIDATION', issues: err.issues }, 400);
  }
  if (err instanceof HTTPException) {
    return err.getResponse();
  }
  console.error('[error]', err);
  return c.json({ error: 'Internal Server Error' }, 500);
}
