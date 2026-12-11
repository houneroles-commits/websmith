import rateLimit from 'express-rate-limit';
import { generateRandomToken } from '../utils/crypto.js';

export const healthMetrics = {
  startedAt: Date.now(),
  totalRequests: 0,
  errorRequests: 0,
  failedPayments: 0,
  lastWebhookAt: null,
  webhookStatus: 'healthy',
  queueBacklog: 0,
};

export function metricsMiddleware(req, res, next) {
  healthMetrics.totalRequests += 1;
  res.on('finish', () => {
    if (res.statusCode >= 500) {
      healthMetrics.errorRequests += 1;
    }
  });
  next();
}

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
});

/**
 * Issues a CSRF cookie and validates X-CSRF-Token on state-changing cookie-auth requests.
 * Bearer-token API requests are inherently immune to CSRF.
 */
export function csrfProtection(req, res, next) {
  if (!req.cookies?.websmith_csrf) {
    res.cookie('websmith_csrf', generateRandomToken(16), {
      httpOnly: false,
      sameSite: 'lax',
      path: '/',
    });
  }

  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) return next();

  // Stripe webhooks & Bearer-authenticated requests bypass CSRF cookie check
  if (req.path.startsWith('/api/webhooks/') || req.headers.authorization?.startsWith('Bearer ')) {
    return next();
  }

  // If using cookie auth without Bearer, require matching X-CSRF-Token header
  if (req.cookies?.websmith_token) {
    const csrfCookie = req.cookies.websmith_csrf;
    const csrfHeader = req.headers['x-csrf-token'];
    if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
      return res.status(403).json({ error: 'Invalid CSRF token' });
    }
  }

  next();
}
