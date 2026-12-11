import cors from 'cors';
import express from 'express';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { publicRoutes } from './routes/publicRoutes';

/**
 * Builds the Express app without starting it.
 * index.ts starts it on a port; the tests use it directly with Supertest.
 */
export function createApp() {
  const app = express();

  app.use(cors({ origin: env.CLIENT_ORIGIN }));
  // Read JSON bodies; refuse very large ones.
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api', publicRoutes);

  // These two must come last: first "no route matched", then "something failed".
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
