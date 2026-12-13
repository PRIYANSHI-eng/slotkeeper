import cors from 'cors';
import express from 'express';
import path from 'node:path';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { adminRoutes } from './routes/adminRoutes';
import { authRoutes } from './routes/authRoutes';
import { publicRoutes } from './routes/publicRoutes';

interface AppOptions {
  /** Folder with the built React app. When given, the API serves the website too. */
  clientDir?: string;
}

/**
 * Builds the Express app without starting it.
 * index.ts starts it on a port; the tests use it directly with Supertest.
 */
export function createApp({ clientDir }: AppOptions = {}) {
  const app = express();

  app.use(cors({ origin: env.CLIENT_ORIGIN }));
  // Read JSON bodies; refuse very large ones.
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api', publicRoutes);

  // Hosted demo: one server for both the API and the website.
  if (clientDir) {
    // Files that exist (JavaScript, CSS, images) are sent as they are.
    app.use(express.static(clientDir));

    // Any other page address (for example /manage) gets index.html, and React
    // Router shows the right page. Unknown /api addresses still get the JSON 404.
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
      res.sendFile(path.join(clientDir, 'index.html'));
    });
  }

  // These two must come last: first "no route matched", then "something failed".
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
