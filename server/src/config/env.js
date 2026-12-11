import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  databaseUrl: process.env.DATABASE_URL || '',
  usePglite: process.env.USE_PGLITE !== 'false' && !process.env.DATABASE_URL,
  pgliteDir: process.env.PGLITE_DIR || path.resolve(__dirname, '../../data/pgdata'),
  jwtSecret: process.env.JWT_SECRET || 'websmith-dev-jwt-secret-change-in-production-64chars',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  encryptionKey:
    process.env.ENCRYPTION_KEY ||
    '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  csrfSecret: process.env.CSRF_SECRET || 'websmith-dev-csrf-secret',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  stripeSecretKey: process.env.STRIPE_SECRET_KEY || '',
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
  platformCommissionBps: Number(process.env.PLATFORM_COMMISSION_BPS || 1000), // 10%
  taxRateBps: Number(process.env.TAX_RATE_BPS || 0),
  autoReleaseDays: Number(process.env.AUTO_RELEASE_DAYS || 7),
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB || 15),
  uploadDir: path.resolve(__dirname, '../../', process.env.UPLOAD_DIR || 'uploads'),
};
