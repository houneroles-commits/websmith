import { verifyAuthToken } from '../utils/crypto.js';
import { query } from '../db/index.js';

/**
 * Extracts and verifies JWT from Authorization Bearer header or auth cookie.
 * Supports admin impersonation via X-Impersonate-User-Id header for support.
 */
export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7)
      : req.cookies?.websmith_token;

    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const decoded = verifyAuthToken(token);
    const userRes = await query(
      `SELECT id, email, role, status, email_verified, preferred_currency, timezone
       FROM users WHERE id = $1`,
      [decoded.sub]
    );

    if (userRes.rows.length === 0) {
      return res.status(401).json({ error: 'User not found' });
    }

    const user = userRes.rows[0];
    if (user.status === 'banned' || user.status === 'suspended') {
      return res.status(403).json({ error: `Account is ${user.status}` });
    }

    req.authUser = user;
    req.user = user;

    // Admin impersonation-view for customer support
    const impersonateId = req.headers['x-impersonate-user-id'];
    if (impersonateId && user.role === 'admin' && impersonateId !== user.id) {
      const targetRes = await query(
        `SELECT id, email, role, status, email_verified, preferred_currency, timezone
         FROM users WHERE id = $1`,
        [impersonateId]
      );
      if (targetRes.rows.length > 0) {
        req.user = { ...targetRes.rows[0], impersonatedBy: user.id };
      }
    }

    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export async function optionalAuth(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7)
    : req.cookies?.websmith_token;

  if (!token) return next();
  try {
    const decoded = verifyAuthToken(token);
    const userRes = await query(
      `SELECT id, email, role, status, email_verified, preferred_currency, timezone
       FROM users WHERE id = $1`,
      [decoded.sub]
    );
    if (userRes.rows.length > 0 && userRes.rows[0].status === 'active') {
      req.user = userRes.rows[0];
    }
  } catch {
    // Ignore invalid optional token
  }
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: `Requires role: ${roles.join(' or ')}` });
    }
    next();
  };
}

export async function requireApprovedDeveloper(req, res, next) {
  if (!req.user || req.user.role !== 'developer') {
    return res.status(403).json({ error: 'Developer account required' });
  }
  const prof = await query(
    `SELECT approval_status FROM developer_profiles WHERE user_id = $1`,
    [req.user.id]
  );
  if (prof.rows.length === 0 || prof.rows[0].approval_status !== 'approved') {
    return res.status(403).json({
      error: 'Your developer profile must be approved by an admin before applying to jobs.',
      code: 'DEVELOPER_NOT_APPROVED',
    });
  }
  next();
}
