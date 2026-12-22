import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import { rateLimit } from 'express-rate-limit';
import { config } from './config.js';
import { pool } from './db.js';
import { cache } from './cache/index.js';
import { storage } from './storage/index.js';
import { requireAuth } from './middleware/auth.js';
import { apiNotFound, errorHandler } from './lib/errors.js';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import postRoutes from './routes/posts.js';
import commentRoutes from './routes/comments.js';
import searchRoutes from './routes/search.js';
import { mediaApi, mediaFiles } from './routes/media.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);

  // Browsers may load images and video from the app itself and, when a public
  // bucket URL is configured, from that bucket.
  const mediaSources = ["'self'", 'data:', 'blob:'];
  if (config.storage.s3.publicUrl) mediaSources.push(new URL(config.storage.s3.publicUrl).origin);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          'img-src': mediaSources,
          'media-src': mediaSources,
          'object-src': ["'none'"],
          // Left off so the app also works over plain http:// before a domain and TLS are set up.
          'upgrade-insecure-requests': null,
        },
      },
      strictTransportSecurity: config.isProd,
    }),
  );
  app.use(compression({ filter: (req, res) => !req.path.startsWith('/media') && compression.filter(req, res) }));

  // Health check for the hosting platform: 200 only when PostgreSQL answers.
  app.get(['/health', '/api/health'], async (req, res) => {
    const status = { status: 'ok', uptime: Math.round(process.uptime()), storage: storage.driver, cache: cache.driver };
    try {
      await pool.query('SELECT 1');
      res.json({ ...status, database: 'up' });
    } catch {
      res.status(503).json({ ...status, status: 'error', database: 'down' });
    }
  });

  app.use('/media', mediaFiles());

  app.use(
    '/api',
    rateLimit({
      windowMs: 60 * 1000,
      limit: 300,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { error: 'Too many requests. Slow down and try again.' },
    }),
    express.json({ limit: '100kb' }),
  );
  app.use('/api/auth', authRoutes);
  app.use('/api/media', mediaApi);
  app.use('/api/users', requireAuth, userRoutes);
  app.use('/api/posts', requireAuth, postRoutes);
  app.use('/api/comments', requireAuth, commentRoutes);
  app.use('/api/search', requireAuth, searchRoutes);
  app.use('/api', apiNotFound);

  // Production: serve the built React app and let the client router handle
  // every other path. In development Vite serves the frontend instead.
  const indexHtml = path.join(config.clientDist, 'index.html');
  if (fs.existsSync(indexHtml)) {
    app.use(
      express.static(config.clientDist, {
        index: false,
        setHeaders: (res, filePath) => {
          // Vite's hashed assets never change; everything else is revalidated.
          const hashed = filePath.includes(`${path.sep}assets${path.sep}`);
          res.setHeader('Cache-Control', hashed ? 'public, max-age=31536000, immutable' : 'no-cache');
        },
      }),
    );
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/media/')) return next();
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtml);
    });
  }

  app.use((req, res) => res.status(404).type('text').send('Not found'));
  app.use(errorHandler);
  return app;
}
