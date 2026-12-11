import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query, transaction } from '../db/index.js';
import { validate, asyncHandler } from '../middleware/validate.js';
import { authenticate } from '../middleware/auth.js';
import { authLimiter } from '../middleware/security.js';
import { generateRandomToken, signAuthToken } from '../utils/crypto.js';
import { notifyUser } from '../services/notifications.js';

const router = express.Router();

const registerSchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['client', 'developer']),
  fullName: z.string().min(2).max(120),
  country: z.string().min(2).max(60).default('US'),
  timezone: z.string().min(2).max(60).default('UTC'),
  preferredCurrency: z.string().length(3).default('USD'),
  companyName: z.string().max(120).optional(),
  headline: z.string().max(160).optional(),
  primarySkills: z.array(z.string()).max(20).optional().default([]),
  yearsExperience: z.number().int().min(0).max(60).optional().default(0),
});

const loginSchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(1),
});

const googleSchema = z.object({
  email: z.string().email().toLowerCase(),
  fullName: z.string().min(2).max(120),
  googleId: z.string().min(3),
  role: z.enum(['client', 'developer']).default('client'),
  avatarUrl: z.string().url().optional().or(z.literal('')),
});

function setAuthCookie(res, token) {
  res.cookie('websmith_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

async function getFullUserProfile(userId) {
  const userRes = await query(
    `SELECT id, email, role, email_verified, status, preferred_currency, timezone, created_at
     FROM users WHERE id = $1`,
    [userId]
  );
  if (userRes.rows.length === 0) return null;
  const user = userRes.rows[0];

  let profile = null;
  if (user.role === 'client') {
    const p = await query(`SELECT * FROM client_profiles WHERE user_id = $1`, [user.id]);
    profile = p.rows[0] || null;
  } else if (user.role === 'developer') {
    const p = await query(`SELECT * FROM developer_profiles WHERE user_id = $1`, [user.id]);
    const skills = await query(
      `SELECT s.id, s.name, s.slug
       FROM skills s
       JOIN developer_skills ds ON ds.skill_id = s.id
       WHERE ds.developer_id = $1`,
      [user.id]
    );
    profile = p.rows[0] ? { ...p.rows[0], skills: skills.rows } : null;
  }

  const unreadRes = await query(
    `SELECT COUNT(*)::int AS count FROM notifications WHERE user_id = $1 AND is_read = FALSE`,
    [user.id]
  );

  return {
    ...user,
    profile,
    unreadNotifications: unreadRes.rows[0]?.count || 0,
  };
}

router.post(
  '/register',
  authLimiter,
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const {
      email,
      password,
      role,
      fullName,
      country,
      timezone,
      preferredCurrency,
      companyName,
      headline,
      primarySkills,
      yearsExperience,
    } = req.body;

    const existing = await query(`SELECT id FROM users WHERE email = $1`, [email]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const verificationToken = generateRandomToken(20);

    const user = await transaction(async (tx) => {
      const uRes = await tx.query(
        `INSERT INTO users (email, password_hash, role, email_verified, email_verification_token, preferred_currency, timezone)
         VALUES ($1, $2, $3, FALSE, $4, $5, $6)
         RETURNING id, email, role, email_verified, status, preferred_currency, timezone`,
        [email, passwordHash, role, verificationToken, preferredCurrency.toUpperCase(), timezone]
      );
      const created = uRes.rows[0];

      if (role === 'client') {
        await tx.query(
          `INSERT INTO client_profiles (user_id, full_name, company_name, country)
           VALUES ($1, $2, $3, $4)`,
          [created.id, fullName, companyName || '', country]
        );
      } else {
        await tx.query(
          `INSERT INTO developer_profiles (user_id, full_name, headline, country, years_experience, approval_status)
           VALUES ($1, $2, $3, $4, $5, 'pending')`,
          [created.id, fullName, headline || 'Full-Stack Web Developer', country, yearsExperience || 0]
        );
        for (const skillName of primarySkills || []) {
          const clean = skillName.trim();
          if (!clean) continue;
          const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, '-');
          const sRes = await tx.query(
            `INSERT INTO skills (name, slug) VALUES ($1, $2)
             ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
            [clean, slug]
          );
          await tx.query(
            `INSERT INTO developer_skills (developer_id, skill_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [created.id, sRes.rows[0].id]
          );
        }
      }
      return created;
    });

    await notifyUser({
      userId: user.id,
      type: 'welcome',
      title: 'Welcome to Websmith',
      body:
        role === 'developer'
          ? 'Complete your developer profile so an admin can approve your account to apply for projects.'
          : 'Your client account is ready. Post your first website project to receive proposals.',
      link: role === 'developer' ? '/developer/profile' : '/client/post-job',
    });

    const token = signAuthToken(user);
    setAuthCookie(res, token);
    const fullUser = await getFullUserProfile(user.id);

    res.status(201).json({
      token,
      user: fullUser,
      verificationToken: process.env.NODE_ENV !== 'production' ? verificationToken : undefined,
    });
  })
);

router.post(
  '/login',
  authLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const uRes = await query(`SELECT * FROM users WHERE email = $1`, [email]);
    if (uRes.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const user = uRes.rows[0];
    if (!user.password_hash) {
      return res.status(401).json({ error: 'Please sign in with Google for this account' });
    }
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    if (user.status !== 'active') {
      return res.status(403).json({ error: `Account is ${user.status}` });
    }

    await query(`UPDATE users SET last_login_at = NOW() WHERE id = $1`, [user.id]);
    const token = signAuthToken(user);
    setAuthCookie(res, token);
    const fullUser = await getFullUserProfile(user.id);

    res.json({ token, user: fullUser });
  })
);

router.post(
  '/google',
  authLimiter,
  validate(googleSchema),
  asyncHandler(async (req, res) => {
    const { email, fullName, googleId, role, avatarUrl } = req.body;

    let uRes = await query(`SELECT * FROM users WHERE google_id = $1 OR email = $2`, [
      googleId,
      email,
    ]);

    let user;
    if (uRes.rows.length === 0) {
      user = await transaction(async (tx) => {
        const created = (
          await tx.query(
            `INSERT INTO users (email, google_id, role, email_verified)
             VALUES ($1, $2, $3, TRUE)
             RETURNING *`,
            [email, googleId, role]
          )
        ).rows[0];

        if (role === 'client') {
          await tx.query(
            `INSERT INTO client_profiles (user_id, full_name, avatar_url)
             VALUES ($1, $2, $3)`,
            [created.id, fullName, avatarUrl || '']
          );
        } else {
          await tx.query(
            `INSERT INTO developer_profiles (user_id, full_name, avatar_url, approval_status)
             VALUES ($1, $2, $3, 'pending')`,
            [created.id, fullName, avatarUrl || '']
          );
        }
        return created;
      });
    } else {
      user = uRes.rows[0];
      if (!user.google_id) {
        await query(`UPDATE users SET google_id = $1, email_verified = TRUE WHERE id = $2`, [
          googleId,
          user.id,
        ]);
      }
      if (user.status !== 'active') {
        return res.status(403).json({ error: `Account is ${user.status}` });
      }
    }

    const token = signAuthToken(user);
    setAuthCookie(res, token);
    const fullUser = await getFullUserProfile(user.id);
    res.json({ token, user: fullUser });
  })
);

router.post(
  '/verify-email',
  validate(z.object({ token: z.string().min(6) })),
  asyncHandler(async (req, res) => {
    const { token } = req.body;
    const result = await query(
      `UPDATE users
       SET email_verified = TRUE, email_verification_token = NULL, updated_at = NOW()
       WHERE email_verification_token = $1
       RETURNING id, email`,
      [token]
    );
    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'Invalid or expired verification token' });
    }
    res.json({ message: 'Email verified successfully' });
  })
);

router.post(
  '/forgot-password',
  authLimiter,
  validate(z.object({ email: z.string().email().toLowerCase() })),
  asyncHandler(async (req, res) => {
    const { email } = req.body;
    const resetToken = generateRandomToken(20);
    const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    const result = await query(
      `UPDATE users
       SET password_reset_token = $1, password_reset_expires = $2, updated_at = NOW()
       WHERE email = $3
       RETURNING id`,
      [resetToken, expires.toISOString(), email]
    );

    if (result.rows.length > 0 && process.env.NODE_ENV !== 'test') {
      console.log(`[email-dispatch] Password reset token for ${email}: ${resetToken}`);
    }

    res.json({
      message: 'If an account exists for that email, a password reset link has been sent.',
      resetToken: process.env.NODE_ENV !== 'production' ? resetToken : undefined,
    });
  })
);

router.post(
  '/reset-password',
  authLimiter,
  validate(
    z.object({
      token: z.string().min(6),
      newPassword: z.string().min(8),
    })
  ),
  asyncHandler(async (req, res) => {
    const { token, newPassword } = req.body;
    const hash = await bcrypt.hash(newPassword, 10);

    const result = await query(
      `UPDATE users
       SET password_hash = $1, password_reset_token = NULL, password_reset_expires = NULL, updated_at = NOW()
       WHERE password_reset_token = $2 AND password_reset_expires > NOW()
       RETURNING id`,
      [hash, token]
    );
    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'Invalid or expired reset token' });
    }
    res.json({ message: 'Password updated successfully' });
  })
);

router.post('/logout', (_req, res) => {
  res.clearCookie('websmith_token', { path: '/' });
  res.json({ message: 'Logged out' });
});

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const fullUser = await getFullUserProfile(req.user.id);
    res.json({
      user: fullUser,
      impersonatedBy: req.user.impersonatedBy || null,
    });
  })
);

export default router;
