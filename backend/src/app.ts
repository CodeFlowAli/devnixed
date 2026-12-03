import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env.ts';
import { apiRateLimiter, errorHandler, notFoundHandler } from './middleware/security.ts';
import { v1Router } from './routes/index.ts';

export function createApiApp(options?: { mountNotFound?: boolean }): Express {
  const app = express();
  app.set('trust proxy', 1);

  // Security headers (frameguard disabled to preserve AI Studio iframe preview compatibility)
  app.use(
    helmet({
      frameguard: false,
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  // Strict origin allowlist CORS — never wildcard '*' on credentialed API endpoints
  const allowedOrigins = new Set(
    [
      env.FRONTEND_URL,
      env.BACKEND_URL,
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'http://localhost:5173',
    ]
      .filter(Boolean)
      .map((u) => {
        try {
          return new URL(u).origin;
        } catch {
          return u;
        }
      })
  );

  app.use(
    cors({
      origin(origin, callback) {
        // Allow same-origin requests, server-to-server calls, and configured origins
        if (!origin || allowedOrigins.has(origin) || origin.endsWith('.run.app')) {
          return callback(null, true);
        }
        return callback(new Error(`CORS origin denied: ${origin}`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'X-School-Id',
        'X-Requested-With',
      ],
    })
  );

  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true, limit: '5mb' }));
  app.use(cookieParser());

  // Apply API rate limiter and mount versioned REST endpoints
  app.use('/api/v1', apiRateLimiter, v1Router);

  // Catch unmatched /api/* routes with structured JSON 404
  app.use('/api', notFoundHandler);

  if (options?.mountNotFound) {
    app.use(notFoundHandler);
  }

  app.use(errorHandler);
  return app;
}
