import express from 'express';
import { z } from 'zod';
import { query, transaction } from '../db/index.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate, asyncHandler } from '../middleware/validate.js';
import { createConnectOnboarding } from '../services/stripeService.js';
import { recalculateDeveloperReputation } from '../utils/reputation.js';
import { SUPPORTED_CURRENCIES } from '../utils/currency.js';

const router = express.Router();

router.put(
  '/preferences',
  authenticate,
  validate(
    z.object({
      preferredCurrency: z
        .string()
        .toUpperCase()
        .refine((c) => Boolean(SUPPORTED_CURRENCIES[c]), 'Unsupported currency')
        .optional(),
      timezone: z.string().min(2).max(60).optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const { preferredCurrency, timezone } = req.body;
    const updated = await query(
      `UPDATE users
       SET preferred_currency = COALESCE($2, preferred_currency),
           timezone = COALESCE($3, timezone),
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, email, role, preferred_currency, timezone`,
      [req.user.id, preferredCurrency || null, timezone || null]
    );
    res.json({ user: updated.rows[0] });
  })
);

router.put(
  '/client-profile',
  authenticate,
  requireRole('client'),
  validate(
    z.object({
      fullName: z.string().min(2).max(120),
      companyName: z.string().max(120).optional().default(''),
      country: z.string().min(2).max(60),
      avatarUrl: z.string().max(500).optional().default(''),
      bio: z.string().max(2000).optional().default(''),
      defaultPaymentMethodLast4: z.string().max(4).optional(),
      defaultPaymentMethodBrand: z.string().max(20).optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const {
      fullName,
      companyName,
      country,
      avatarUrl,
      bio,
      defaultPaymentMethodLast4,
      defaultPaymentMethodBrand,
    } = req.body;

    const updated = await query(
      `UPDATE client_profiles
       SET full_name = $2,
           company_name = $3,
           country = $4,
           avatar_url = $5,
           bio = $6,
           default_payment_method_last4 = COALESCE($7, default_payment_method_last4),
           default_payment_method_brand = COALESCE($8, default_payment_method_brand),
           updated_at = NOW()
       WHERE user_id = $1
       RETURNING *`,
      [
        req.user.id,
        fullName,
        companyName,
        country,
        avatarUrl,
        bio,
        defaultPaymentMethodLast4 ?? null,
        defaultPaymentMethodBrand ?? null,
      ]
    );
    res.json({ profile: updated.rows[0] });
  })
);

router.put(
  '/developer-profile',
  authenticate,
  requireRole('developer'),
  validate(
    z.object({
      fullName: z.string().min(2).max(120),
      headline: z.string().max(160).optional().default(''),
      bio: z.string().max(4000).optional().default(''),
      country: z.string().min(2).max(60),
      avatarUrl: z.string().max(500).optional().default(''),
      hourlyRateCents: z.number().int().min(500).max(500000),
      availability: z.enum(['available', 'busy', 'unavailable']),
      portfolioLinks: z.array(z.string()).max(10).optional().default([]),
      portfolioItems: z
        .array(
          z.object({
            title: z.string().min(1).max(120),
            url: z.string().max(500).optional().default(''),
            imageUrl: z.string().max(500).optional().default(''),
            description: z.string().max(500).optional().default(''),
          })
        )
        .max(12)
        .optional()
        .default([]),
      certifications: z.array(z.string()).max(15).optional().default([]),
      languages: z.array(z.string()).max(10).optional().default(['English']),
      skills: z.array(z.string()).max(25).optional().default([]),
    })
  ),
  asyncHandler(async (req, res) => {
    const {
      fullName,
      headline,
      bio,
      country,
      avatarUrl,
      hourlyRateCents,
      availability,
      portfolioLinks,
      portfolioItems,
      certifications,
      languages,
      skills,
    } = req.body;

    const profile = await transaction(async (tx) => {
      const updated = await tx.query(
        `UPDATE developer_profiles
         SET full_name = $2,
             headline = $3,
             bio = $4,
             country = $5,
             avatar_url = $6,
             hourly_rate_cents = $7,
             availability = $8,
             portfolio_links = $9::jsonb,
             portfolio_items = $10::jsonb,
             certifications = $11::jsonb,
             languages = $12::jsonb,
             updated_at = NOW()
         WHERE user_id = $1
         RETURNING *`,
        [
          req.user.id,
          fullName,
          headline,
          bio,
          country,
          avatarUrl,
          hourlyRateCents,
          availability,
          JSON.stringify(portfolioLinks),
          JSON.stringify(portfolioItems),
          JSON.stringify(certifications),
          JSON.stringify(languages),
        ]
      );

      await tx.query(`DELETE FROM developer_skills WHERE developer_id = $1`, [req.user.id]);
      for (const skillName of skills) {
        const clean = skillName.trim();
        if (!clean) continue;
        const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const sRes = await tx.query(
          `INSERT INTO skills (name, slug)
           VALUES ($1, $2)
           ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
           RETURNING id`,
          [clean, slug]
        );
        await tx.query(
          `INSERT INTO developer_skills (developer_id, skill_id)
           VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [req.user.id, sRes.rows[0].id]
        );
      }

      return updated.rows[0];
    });

    await recalculateDeveloperReputation(req.user.id);
    res.json({ profile });
  })
);

router.post(
  '/developer/stripe-onboarding',
  authenticate,
  requireRole('developer'),
  asyncHandler(async (req, res) => {
    const devRes = await query(
      `SELECT stripe_account_id, country FROM developer_profiles WHERE user_id = $1`,
      [req.user.id]
    );
    const existing = devRes.rows[0];

    const result = await createConnectOnboarding({
      developerId: req.user.id,
      email: req.user.email,
      country: existing?.country || 'US',
      existingAccountId: existing?.stripe_account_id,
    });

    await query(
      `UPDATE developer_profiles
       SET stripe_account_id = $2,
           stripe_onboarding_complete = $3,
           updated_at = NOW()
       WHERE user_id = $1`,
      [req.user.id, result.accountId, result.completedImmediately]
    );

    await recalculateDeveloperReputation(req.user.id);
    res.json(result);
  })
);

/**
 * GDPR Data Export
 */
router.get(
  '/export',
  authenticate,
  asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const [user, clientProfile, devProfile, jobs, applications, messages, payments, payouts] =
      await Promise.all([
        query(
          `SELECT id, email, role, email_verified, preferred_currency, timezone, created_at FROM users WHERE id = $1`,
          [userId]
        ),
        query(`SELECT * FROM client_profiles WHERE user_id = $1`, [userId]),
        query(`SELECT * FROM developer_profiles WHERE user_id = $1`, [userId]),
        query(`SELECT * FROM jobs WHERE client_id = $1 OR hired_developer_id = $1`, [userId]),
        query(`SELECT * FROM applications WHERE developer_id = $1`, [userId]),
        query(`SELECT * FROM messages WHERE sender_id = $1`, [userId]),
        query(`SELECT * FROM payments WHERE user_id = $1`, [userId]),
        query(`SELECT * FROM payouts WHERE developer_id = $1`, [userId]),
      ]);

    res.setHeader('Content-Disposition', 'attachment; filename="websmith-gdpr-export.json"');
    res.json({
      exportedAt: new Date().toISOString(),
      user: user.rows[0],
      clientProfile: clientProfile.rows[0] || null,
      developerProfile: devProfile.rows[0] || null,
      jobs: jobs.rows,
      applications: applications.rows,
      messages: messages.rows,
      payments: payments.rows,
      payouts: payouts.rows,
    });
  })
);

/**
 * GDPR Account Deletion (anonymizes PII while preserving financial ledger integrity)
 */
router.delete(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const userId = req.user.id;
    await transaction(async (tx) => {
      await tx.query(
        `UPDATE users
         SET email = $2,
             password_hash = NULL,
             google_id = NULL,
             status = 'banned',
             updated_at = NOW()
         WHERE id = $1`,
        [userId, `deleted-${userId}@anonymized.websmith.invalid`]
      );
      await tx.query(
        `UPDATE client_profiles SET full_name = 'Deleted User', company_name = '', avatar_url = '', bio = '' WHERE user_id = $1`,
        [userId]
      );
      await tx.query(
        `UPDATE developer_profiles SET full_name = 'Deleted User', headline = '', bio = '', avatar_url = '' WHERE user_id = $1`,
        [userId]
      );
    });
    res.clearCookie('websmith_token', { path: '/' });
    res.json({ message: 'Account deleted and personal data anonymized.' });
  })
);

export default router;
