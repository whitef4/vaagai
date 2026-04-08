import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { Prisma } from '@prisma/client';
import multer from 'multer';

import { env } from './env.js';
import { prisma } from './lib/prisma.js';
import { getMetricsSnapshot, markRequestFinished, markRequestStarted, recordOperationalAlert } from './lib/observability.js';
import { requireAdmin } from './middleware/require-admin.js';
import { apiRouter } from './routes.js';

export const createApp = () => {
  const app = express();
  const uploadsDir = path.resolve(process.cwd(), 'apps', 'api', 'uploads');
  const allowedOrigins = new Set(
    env.frontendUrl
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean),
  );

  const isAllowedOrigin = (origin?: string) => {
    if (!origin) return true;
    if (allowedOrigins.has(origin)) return true;

    if (env.nodeEnv !== 'production') {
      try {
        const parsed = new URL(origin);
        const isLocalHost = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
        if (isLocalHost && (parsed.protocol === 'http:' || parsed.protocol === 'https:')) {
          return true;
        }
      } catch {
        return false;
      }
    }

    return false;
  };

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(
    helmet({
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use((req, res, next) => {
    const startedAtMs = markRequestStarted();
    res.on('finish', () => {
      markRequestFinished({
        method: req.method,
        path: req.originalUrl,
        statusCode: res.statusCode,
        startedAtMs,
      });
    });
    next();
  });

  app.use((req, res, next) => {
    const requestId = crypto.randomUUID();
    req.headers['x-request-id'] = requestId;
    res.setHeader('x-request-id', requestId);
    next();
  });

  app.use(
    cors({
      origin: (origin, callback) => {
        if (isAllowedOrigin(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('Not allowed by CORS'));
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      credentials: true,
    }),
  );

  app.use('/api/payments/webhook', express.raw({ type: 'application/json' }));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(
    '/uploads',
    express.static(uploadsDir, {
      etag: true,
      immutable: true,
      maxAge: '30d',
      setHeaders: (res, filePath) => {
        res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
        if (/\.(mp4|webm|mov|m4v|ogg)$/i.test(filePath)) {
          res.setHeader('Accept-Ranges', 'bytes');
        }
      },
    }),
  );
  app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));

  app.use(
    '/api',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 200,
      standardHeaders: true,
      legacyHeaders: false,
    }),
  );

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.get('/api/ready', async (_req, res) => {
    try {
      await (prisma as unknown as { $runCommandRaw: (command: unknown) => Promise<unknown> }).$runCommandRaw({
        ping: 1,
      });
      res.status(200).json({ ok: true, db: 'up' });
    } catch {
      res.status(503).json({ ok: false, db: 'down' });
    }
  });

  app.get('/api/metrics', requireAdmin, (_req, res) => {
    res.status(200).json({ metrics: getMetricsSnapshot() });
  });

  app.use('/api', apiRouter);

  app.use((error: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    void next;
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        res.status(409).json({ message: 'Resource already exists' });
        return;
      }
    }

    if (error instanceof Prisma.PrismaClientValidationError) {
      res.status(400).json({ message: 'Invalid database input' });
      return;
    }

    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({ message: 'File too large. Please upload a smaller file.' });
        return;
      }
      res.status(400).json({ message: error.message });
      return;
    }

    if (
      error instanceof Error &&
      (error.message.includes('image') ||
        error.message.includes('video') ||
        error.message.includes('media') ||
        error.message.includes('Unsupported'))
    ) {
      res.status(400).json({ message: error.message });
      return;
    }

    console.error(error);
    void recordOperationalAlert({
      source: 'api-error-handler',
      level: 'ERROR',
      message: error instanceof Error ? error.message : 'Unknown internal error',
      payload: {
        name: error instanceof Error ? error.name : 'UnknownError',
      },
    }).catch(() => {
      // Ignore alert persistence failures inside error middleware.
    });
    res.status(500).json({ message: 'Internal server error' });
  });

  return app;
};
