import { Hono } from 'hono';
import type { AppEnv } from '../config/env';
import { authRoutes } from './auth';
import { pinRoutes } from './pins';
import { likeRoutes } from './likes';
import { reportRoutes } from './reports';
import { fileRoutes } from './files';

export const api = new Hono<AppEnv>();

api.route('/auth', authRoutes);
api.route('/pins', pinRoutes);
api.route('/likes', likeRoutes);
api.route('/reports', reportRoutes);
api.route('/files', fileRoutes);
