import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { logger } from 'hono/logger';
import type { Bindings } from './config/env';
import { getEnv, initEnv } from './config/env';
import { onError, notFound } from './middleware/errorHandler';
import { withPrisma } from './utils/prisma';
import { api } from './routes';

const app = new Hono<{ Bindings: Bindings }>();

app.use('*', async (c, next) => {
  initEnv(c.env);
  await next();
});

app.use('/api/*', (c, next) => withPrisma(c.executionCtx, next));

app.use('*', secureHeaders());
app.use('*', async (c, next) => {
  const { CORS_ORIGINS, NODE_ENV } = getEnv();
  return cors({
    origin: (origin) => (!origin || CORS_ORIGINS.includes(origin) || NODE_ENV !== 'production' ? origin : CORS_ORIGINS[0]),
    credentials: true,
  })(c, next);
});
app.use('*', logger());

app.get('/health', (c) => c.json({ status: 'ok', timestamp: new Date().toISOString() }));
app.route('/api', api);

app.notFound(notFound);
app.onError(onError);

export default { fetch: app.fetch };
