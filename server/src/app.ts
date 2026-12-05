import { accessSync, constants } from 'node:fs';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Router } from 'express';
import helmet from 'helmet';
import { sql } from 'drizzle-orm';
import type { Config } from './config/env.js';
import type { Database } from './db/client.js';
import { authRoutes } from './modules/auth/routes.js';
import { readingRoutes } from './modules/readings/routes.js';
import { reportRoutes } from './modules/reports/routes.js';
import { ApiError, handleError, success } from './utils/http.js';

export function createApp(db: Database, config: Config) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxyHops);
  app.use(
    helmet({ strictTransportSecurity: config.production ? undefined : false }),
  );

  const api = Router();
  api.use(cors({ origin: config.clientOrigin, credentials: true }));
  api.use((request, response, next) => {
    response.set('Cache-Control', 'no-store');
    if (
      ['GET', 'HEAD', 'OPTIONS'].includes(request.method) ||
      request.get('origin') === config.clientOrigin
    ) {
      next();
      return;
    }
    next(
      new ApiError(
        403,
        'ORIGIN_FORBIDDEN',
        'The request origin is not allowed.',
      ),
    );
  });
  api.use(express.json({ limit: '16kb' }), cookieParser());
  api.get('/health', async (_request, response) => {
    try {
      await db.execute(sql`select 1`);
    } catch {
      throw new ApiError(
        503,
        'DATABASE_UNAVAILABLE',
        'The database is unavailable.',
      );
    }
    success(response, { status: 'ok' });
  });
  api.use('/auth', authRoutes(db, config));
  api.use('/readings', readingRoutes(db, config));
  api.use('/reports', reportRoutes(db, config));
  api.use((_request, _response, next) =>
    next(new ApiError(404, 'NOT_FOUND', 'Endpoint not found.')),
  );
  app.use('/api/v1', api);

  if (config.production) {
    const client = new URL('../../client/dist/', import.meta.url);
    const index = fileURLToPath(new URL('index.html', client));
    accessSync(index, constants.R_OK);
    app.use(express.static(fileURLToPath(client), { index: false }));
    app.get(
      ['/', '/login', '/register', '/readings', '/reports'],
      (_request, response) => response.sendFile(index),
    );
  }

  app.use(handleError);
  return app;
}
