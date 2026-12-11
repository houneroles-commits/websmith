import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { apiLimiter, csrfProtection, metricsMiddleware } from './middleware/security.js';
import authRoutes from './routes/auth.js';
import accountRoutes from './routes/account.js';
import jobsRoutes from './routes/jobs.js';
import paymentsRoutes from './routes/payments.js';
import chatRoutes from './routes/chat.js';
import uploadsRoutes from './routes/uploads.js';
import marketplaceRoutes from './routes/marketplace.js';
import adminRoutes from './routes/admin.js';

export function createApp() {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: env.clientUrl,
      credentials: true,
    })
  );
  app.use(metricsMiddleware);
  app.use(cookieParser());

  // Stripe webhook requires raw body before json() parser
  app.use('/api/payments/webhook', paymentsRoutes);

  app.use(express.json({ limit: '4mb' }));
  app.use(apiLimiter);
  app.use(csrfProtection);

  app.use('/uploads', express.static(env.uploadDir));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'websmith-api', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/account', accountRoutes);
  app.use('/api/jobs', jobsRoutes);
  app.use('/api/payments', paymentsRoutes);
  app.use('/api/chat', chatRoutes);
  app.use('/api/uploads', uploadsRoutes);
  app.use('/api/marketplace', marketplaceRoutes);
  app.use('/api/admin', adminRoutes);

  app.use((err, _req, res, _next) => {
    const status = err.statusCode || 500;
    if (status >= 500 && env.nodeEnv !== 'test') {
      console.error('[server-error]', err);
    }
    res.status(status).json({
      error: err.message || 'Internal server error',
      code: err.code,
    });
  });

  return app;
}
