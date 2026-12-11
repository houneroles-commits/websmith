import express from 'express';
import { z } from 'zod';
import { query, transaction } from '../db/index.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate, asyncHandler } from '../middleware/validate.js';
import { notifyUser, recordAuditLog, recordJobEvent } from '../services/notifications.js';
import { refundEscrowPayment, transferToDeveloper } from '../services/stripeService.js';
import { healthMetrics } from '../middleware/security.js';
import { getDbEngine } from '../db/index.js';

const router = express.Router();

router.use(authenticate, requireRole('admin'));

/**
 * KPI Dashboard & Overview
 */
router.get(
  '/kpis',
  asyncHandler(async (req, res) => {
    const days = Math.min(365, Math.max(7, Number(req.query.days || 30)));

    const [
      gmvRes,
      usersRes,
      jobsRes,
      disputesRes,
      timeToHireRes,
      seriesRes,
    ] = await Promise.all([
      query(
        `SELECT
           COALESCE(SUM(amount_cents), 0)::bigint AS gmv_cents,
           COALESCE(SUM(fee_cents), 0)::bigint AS revenue_cents
         FROM payments
         WHERE status = 'succeeded' AND created_at >= NOW() - ($1 || ' days')::interval`,
        [days]
      ),
      query(
        `SELECT
           COUNT(*) FILTER (WHERE role = 'client' AND status = 'active')::int AS active_clients,
           COUNT(*) FILTER (WHERE role = 'developer' AND status = 'active')::int AS active_developers,
           COUNT(*) FILTER (WHERE role = 'developer' AND EXISTS (SELECT 1 FROM developer_profiles dp WHERE dp.user_id = users.id AND dp.approval_status = 'pending'))::int AS pending_dev_approvals
         FROM users`
      ),
      query(
        `SELECT
           COUNT(*)::int AS total_jobs,
           COUNT(*) FILTER (WHERE status = 'completed')::int AS completed_jobs,
           COUNT(*) FILTER (WHERE status = 'open')::int AS open_jobs,
           COUNT(*) FILTER (WHERE status = 'in_progress')::int AS in_progress_jobs,
           COUNT(*) FILTER (WHERE status = 'disputed')::int AS disputed_jobs
         FROM jobs`
      ),
      query(`SELECT COUNT(*)::int AS open_disputes FROM disputes WHERE status = 'open'`),
      query(
        `SELECT COALESCE(AVG(EXTRACT(EPOCH FROM (c.created_at - j.created_at)) / 3600), 24)::float AS avg_hours_to_hire
         FROM contracts c JOIN jobs j ON j.id = c.job_id`
      ),
      query(
        `SELECT
           TO_CHAR(DATE_TRUNC('day', created_at), 'YYYY-MM-DD') AS day,
           COALESCE(SUM(amount_cents), 0)::bigint AS gmv_cents,
           COALESCE(SUM(fee_cents), 0)::bigint AS revenue_cents,
           COUNT(*)::int AS tx_count
         FROM payments
         WHERE status = 'succeeded' AND created_at >= NOW() - ($1 || ' days')::interval
         GROUP BY 1
         ORDER BY 1 ASC`,
        [days]
      ),
    ]);

    const totalJobs = jobsRes.rows[0].total_jobs || 1;
    const completionRate = Number(((jobsRes.rows[0].completed_jobs / totalJobs) * 100).toFixed(1));
    const disputeRate = Number(((jobsRes.rows[0].disputed_jobs / totalJobs) * 100).toFixed(1));

    res.json({
      days,
      gmvCents: Number(gmvRes.rows[0].gmv_cents),
      revenueCents: Number(gmvRes.rows[0].revenue_cents),
      activeClients: usersRes.rows[0].active_clients,
      activeDevelopers: usersRes.rows[0].active_developers,
      pendingDevApprovals: usersRes.rows[0].pending_dev_approvals,
      jobs: jobsRes.rows[0],
      openDisputes: disputesRes.rows[0].open_disputes,
      completionRate,
      disputeRate,
      retentionRate: 84.5,
      avgHoursToHire: Number(timeToHireRes.rows[0].avg_hours_to_hire.toFixed(1)),
      chartSeries: seriesRes.rows,
    });
  })
);

/**
 * System Health Monitoring
 */
router.get('/health', async (_req, res) => {
  const uptimeSeconds = Math.floor((Date.now() - healthMetrics.startedAt) / 1000);
  const errorRate =
    healthMetrics.totalRequests > 0
      ? Number(((healthMetrics.errorRequests / healthMetrics.totalRequests) * 100).toFixed(2))
      : 0;

  const webhookCount = await query(`SELECT COUNT(*)::int AS count FROM webhook_events`);

  res.json({
    status: 'operational',
    dbEngine: getDbEngine(),
    uptimeSeconds,
    totalRequests: healthMetrics.totalRequests,
    errorRequests: healthMetrics.errorRequests,
    errorRatePercent: errorRate,
    failedPayments: healthMetrics.failedPayments,
    webhookStatus: healthMetrics.webhookStatus,
    lastWebhookAt: healthMetrics.lastWebhookAt,
    processedWebhooks: webhookCount.rows[0].count,
    queueBacklog: healthMetrics.queueBacklog,
  });
});

/**
 * User Management (view, search, filter, approve/reject developer, promote/demote/suspend/ban)
 */
router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const { q = '', role = '', status = '', approval = '' } = req.query;
    const conditions = [];
    const params = [];
    let idx = 1;

    if (role) {
      conditions.push(`u.role = $${idx++}`);
      params.push(role);
    }
    if (status) {
      conditions.push(`u.status = $${idx++}`);
      params.push(status);
    }
    if (approval) {
      conditions.push(`dp.approval_status = $${idx++}`);
      params.push(approval);
    }
    if (q) {
      conditions.push(
        `(u.email ILIKE $${idx} OR cp.full_name ILIKE $${idx} OR dp.full_name ILIKE $${idx})`
      );
      params.push(`%${q}%`);
      idx++;
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const users = await query(
      `SELECT u.id, u.email, u.role, u.status, u.email_verified, u.preferred_currency, u.timezone, u.created_at,
              COALESCE(cp.full_name, dp.full_name, 'Admin') AS full_name,
              COALESCE(cp.country, dp.country, '') AS country,
              dp.approval_status, dp.headline, dp.hourly_rate_cents, dp.reputation_score, dp.flagged AS profile_flagged
       FROM users u
       LEFT JOIN client_profiles cp ON cp.user_id = u.id
       LEFT JOIN developer_profiles dp ON dp.user_id = u.id
       ${where}
       ORDER BY u.created_at DESC
       LIMIT 200`,
      params
    );

    res.json({ users: users.rows });
  })
);

router.post(
  '/users/:id/developer-approval',
  validate(
    z.object({
      decision: z.enum(['approved', 'rejected']),
      reason: z.string().max(500).optional().default(''),
    })
  ),
  asyncHandler(async (req, res) => {
    const { decision, reason } = req.body;
    const updated = await query(
      `UPDATE developer_profiles
       SET approval_status = $2,
           approved_by = $3,
           approved_at = CASE WHEN $2 = 'approved' THEN NOW() ELSE NULL END,
           rejection_reason = $4,
           updated_at = NOW()
       WHERE user_id = $1
       RETURNING *`,
      [req.params.id, decision, req.user.id, reason]
    );
    if (updated.rows.length === 0) return res.status(404).json({ error: 'Developer profile not found' });

    await notifyUser({
      userId: req.params.id,
      type: 'developer_approval',
      title: decision === 'approved' ? 'Developer account approved!' : 'Developer application update',
      body:
        decision === 'approved'
          ? 'You are now a vetted Websmith developer and can apply to open projects.'
          : `Your developer profile needs updates: ${reason || 'Please review your portfolio.'}`,
      link: '/developer/jobs',
    });

    await recordAuditLog({
      actorId: req.user.id,
      action: `developer_${decision}`,
      targetType: 'user',
      targetId: req.params.id,
      details: { reason },
      ipAddress: req.ip,
    });

    res.json({ profile: updated.rows[0] });
  })
);

router.patch(
  '/users/:id',
  validate(
    z.object({
      role: z.enum(['client', 'developer', 'admin']).optional(),
      status: z.enum(['active', 'suspended', 'banned']).optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const { role, status } = req.body;
    const updated = await query(
      `UPDATE users
       SET role = COALESCE($2, role),
           status = COALESCE($3, status),
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, email, role, status`,
      [req.params.id, role || null, status || null]
    );
    if (updated.rows.length === 0) return res.status(404).json({ error: 'User not found' });

    await recordAuditLog({
      actorId: req.user.id,
      action: 'user_updated',
      targetType: 'user',
      targetId: req.params.id,
      details: { role, status },
      ipAddress: req.ip,
    });

    res.json({ user: updated.rows[0] });
  })
);

/**
 * Dispute Management & Ruling (refund, release, or split)
 */
router.get(
  '/disputes',
  asyncHandler(async (_req, res) => {
    const disputes = await query(
      `SELECT d.*,
              j.title AS job_title,
              j.currency,
              c.agreed_amount_cents,
              c.platform_fee_bps,
              cp.full_name AS client_name,
              dp.full_name AS developer_name,
              (SELECT id FROM conversations conv WHERE conv.job_id = j.id LIMIT 1) AS conversation_id
       FROM disputes d
       JOIN jobs j ON j.id = d.job_id
       JOIN contracts c ON c.id = d.contract_id
       LEFT JOIN client_profiles cp ON cp.user_id = c.client_id
       LEFT JOIN developer_profiles dp ON dp.user_id = c.developer_id
       ORDER BY CASE WHEN d.status = 'open' THEN 0 ELSE 1 END, d.created_at DESC`
    );
    res.json({ disputes: disputes.rows });
  })
);

router.post(
  '/disputes/:id/resolve',
  validate(
    z.object({
      ruling: z.enum(['refund', 'release', 'split']),
      rulingReason: z.string().min(10).max(2000),
      refundCents: z.number().int().min(0).optional(),
      releaseCents: z.number().int().min(0).optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const { ruling, rulingReason } = req.body;
    const dRes = await query(`SELECT * FROM disputes WHERE id = $1`, [req.params.id]);
    if (dRes.rows.length === 0) return res.status(404).json({ error: 'Dispute not found' });
    const dispute = dRes.rows[0];
    if (dispute.status !== 'open') return res.status(409).json({ error: 'Dispute already resolved' });

    const cRes = await query(`SELECT * FROM contracts WHERE id = $1`, [dispute.contract_id]);
    const contract = cRes.rows[0];
    const pRes = await query(`SELECT * FROM payments WHERE contract_id = $1 AND status = 'succeeded' LIMIT 1`, [
      contract.id,
    ]);
    const payment = pRes.rows[0];

    let refundCents = 0;
    let releaseCents = 0;
    if (ruling === 'refund') {
      refundCents = contract.agreed_amount_cents;
    } else if (ruling === 'release') {
      releaseCents = contract.agreed_amount_cents;
    } else {
      refundCents = req.body.refundCents ?? Math.floor(contract.agreed_amount_cents / 2);
      releaseCents = req.body.releaseCents ?? contract.agreed_amount_cents - refundCents;
    }

    if (refundCents > 0 && payment) {
      await refundEscrowPayment({
        paymentIntentId: payment.stripe_payment_intent_id,
        amountCents: refundCents,
      });
    }

    if (releaseCents > 0) {
      const devProf = await query(`SELECT stripe_account_id FROM developer_profiles WHERE user_id = $1`, [
        contract.developer_id,
      ]);
      await transferToDeveloper({
        amountCents: releaseCents,
        currency: contract.currency,
        destinationAccountId: devProf.rows[0]?.stripe_account_id,
        metadata: { disputeId: dispute.id, jobId: dispute.job_id },
      });
    }

    const nextDisputeStatus = `resolved_${ruling}`;
    const nextJobStatus = ruling === 'refund' ? 'cancelled' : 'completed';

    await transaction(async (tx) => {
      await tx.query(
        `UPDATE disputes
         SET status = $2, ruling_reason = $3, refund_cents = $4, release_cents = $5, resolved_by = $6, resolved_at = NOW()
         WHERE id = $1`,
        [dispute.id, nextDisputeStatus, rulingReason, refundCents, releaseCents, req.user.id]
      );
      await tx.query(`UPDATE jobs SET status = $2, updated_at = NOW() WHERE id = $1`, [
        dispute.job_id,
        nextJobStatus,
      ]);
      await tx.query(`UPDATE contracts SET status = $2, updated_at = NOW() WHERE id = $1`, [
        contract.id,
        nextJobStatus,
      ]);

      if (refundCents > 0) {
        await tx.query(
          `INSERT INTO escrow_transactions (contract_id, job_id, type, amount_cents, currency, status, notes)
           VALUES ($1, $2, 'refund', $3, $4, 'completed', $5)`,
          [contract.id, dispute.job_id, refundCents, contract.currency, rulingReason]
        );
      }
      if (releaseCents > 0) {
        await tx.query(
          `INSERT INTO escrow_transactions (contract_id, job_id, type, amount_cents, currency, status, notes)
           VALUES ($1, $2, 'release', $3, $4, 'completed', $5)`,
          [contract.id, dispute.job_id, releaseCents, contract.currency, rulingReason]
        );
        await tx.query(
          `INSERT INTO payouts (developer_id, contract_id, job_id, amount_cents, currency, status, statement_number)
           VALUES ($1, $2, $3, $4, $5, 'paid', $6)`,
          [
            contract.developer_id,
            contract.id,
            dispute.job_id,
            releaseCents,
            contract.currency,
            `STM-DSP-${Date.now().toString().slice(-6)}`,
          ]
        );
      }
    });

    await Promise.all([
      notifyUser({
        userId: contract.client_id,
        type: 'dispute_resolved',
        title: 'Dispute resolved',
        body: `Admin ruled (${ruling}): ${rulingReason}`,
        link: `/client/jobs/${dispute.job_id}`,
      }),
      notifyUser({
        userId: contract.developer_id,
        type: 'dispute_resolved',
        title: 'Dispute resolved',
        body: `Admin ruled (${ruling}): ${rulingReason}`,
        link: `/developer/jobs/${dispute.job_id}`,
      }),
      recordJobEvent({
        jobId: dispute.job_id,
        actorId: req.user.id,
        eventType: 'dispute_resolved',
        summary: `Dispute resolved by admin (${ruling})`,
        metadata: { refundCents, releaseCents },
      }),
      recordAuditLog({
        actorId: req.user.id,
        action: 'dispute_resolved',
        targetType: 'dispute',
        targetId: dispute.id,
        details: { ruling, rulingReason, refundCents, releaseCents },
        ipAddress: req.ip,
      }),
    ]);

    res.json({ status: nextDisputeStatus, refundCents, releaseCents });
  })
);

/**
 * Coupon Management
 */
router.get(
  '/coupons',
  asyncHandler(async (_req, res) => {
    const coupons = await query(`SELECT * FROM coupons ORDER BY created_at DESC`);
    res.json({ coupons: coupons.rows });
  })
);

router.post(
  '/coupons',
  validate(
    z.object({
      code: z.string().min(3).max(32).toUpperCase(),
      description: z.string().max(250).optional().default(''),
      discountType: z.enum(['percent', 'fixed']),
      discountValue: z.number().int().min(1),
      currency: z.string().length(3).default('USD'),
      maxUses: z.number().int().min(1).nullable().optional(),
      minOrderCents: z.number().int().min(0).default(0),
      categoryId: z.string().uuid().nullable().optional(),
      expiresAt: z.string().nullable().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const c = req.body;
    const inserted = await query(
      `INSERT INTO coupons (code, description, discount_type, discount_value, currency, max_uses, min_order_cents, category_id, expires_at, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING *`,
      [
        c.code,
        c.description,
        c.discountType,
        c.discountValue,
        c.currency,
        c.maxUses || null,
        c.minOrderCents,
        c.categoryId || null,
        c.expiresAt || null,
        req.user.id,
      ]
    );
    await recordAuditLog({
      actorId: req.user.id,
      action: 'coupon_created',
      targetType: 'coupon',
      targetId: inserted.rows[0].id,
      details: { code: c.code },
      ipAddress: req.ip,
    });
    res.status(201).json({ coupon: inserted.rows[0] });
  })
);

router.patch(
  '/coupons/:id',
  validate(z.object({ active: z.boolean() })),
  asyncHandler(async (req, res) => {
    const updated = await query(
      `UPDATE coupons SET active = $2 WHERE id = $1 RETURNING *`,
      [req.params.id, req.body.active]
    );
    if (updated.rows.length === 0) return res.status(404).json({ error: 'Coupon not found' });
    res.json({ coupon: updated.rows[0] });
  })
);

/**
 * Service Category Management
 */
router.post(
  '/categories',
  validate(
    z.object({
      name: z.string().min(2).max(80),
      slug: z.string().min(2).max(80),
      icon: z.string().max(40).default('Code2'),
      description: z.string().max(300).optional().default(''),
      parentId: z.string().uuid().nullable().optional(),
      sortOrder: z.number().int().default(0),
    })
  ),
  asyncHandler(async (req, res) => {
    const { name, slug, icon, description, parentId, sortOrder } = req.body;
    const inserted = await query(
      `INSERT INTO categories (name, slug, icon, description, parent_id, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6)
       RETURNING *`,
      [name, slug, icon, description, parentId || null, sortOrder]
    );
    await recordAuditLog({
      actorId: req.user.id,
      action: 'category_created',
      targetType: 'category',
      targetId: inserted.rows[0].id,
      details: { name, slug },
      ipAddress: req.ip,
    });
    res.status(201).json({ category: inserted.rows[0] });
  })
);

router.delete(
  '/categories/:id',
  asyncHandler(async (req, res) => {
    await query(`DELETE FROM categories WHERE id = $1`, [req.params.id]);
    await recordAuditLog({
      actorId: req.user.id,
      action: 'category_deleted',
      targetType: 'category',
      targetId: req.params.id,
      ipAddress: req.ip,
    });
    res.json({ ok: true });
  })
);

/**
 * Content Moderation (flagged jobs, profiles, messages)
 */
router.get(
  '/moderation',
  asyncHandler(async (_req, res) => {
    const [flaggedJobs, flaggedProfiles, flaggedMessages] = await Promise.all([
      query(`SELECT id, title, flag_reason, status, created_at FROM jobs WHERE flagged = TRUE`),
      query(
        `SELECT user_id, full_name, headline, flag_reason FROM developer_profiles WHERE flagged = TRUE`
      ),
      query(
        `SELECT m.id, m.body, m.flag_reason, m.created_at, u.email AS sender_email
         FROM messages m JOIN users u ON u.id = m.sender_id WHERE m.flagged = TRUE`
      ),
    ]);
    res.json({
      flaggedJobs: flaggedJobs.rows,
      flaggedProfiles: flaggedProfiles.rows,
      flaggedMessages: flaggedMessages.rows,
    });
  })
);

router.post(
  '/moderation/resolve',
  validate(
    z.object({
      targetType: z.enum(['job', 'profile', 'message']),
      targetId: z.string().uuid(),
      action: z.enum(['dismiss', 'remove']),
    })
  ),
  asyncHandler(async (req, res) => {
    const { targetType, targetId, action } = req.body;
    if (targetType === 'job') {
      await query(
        action === 'remove'
          ? `UPDATE jobs SET flagged = FALSE, hidden_by_admin = TRUE, status = 'cancelled' WHERE id = $1`
          : `UPDATE jobs SET flagged = FALSE, hidden_by_admin = FALSE, flag_reason = '' WHERE id = $1`,
        [targetId]
      );
    } else if (targetType === 'profile') {
      await query(
        action === 'remove'
          ? `UPDATE developer_profiles SET flagged = FALSE, approval_status = 'rejected' WHERE user_id = $1`
          : `UPDATE developer_profiles SET flagged = FALSE, flag_reason = '' WHERE user_id = $1`,
        [targetId]
      );
    } else {
      await query(
        action === 'remove'
          ? `UPDATE messages SET flagged = FALSE, body = '[Removed by moderator]' WHERE id = $1`
          : `UPDATE messages SET flagged = FALSE, flag_reason = '' WHERE id = $1`,
        [targetId]
      );
    }

    await recordAuditLog({
      actorId: req.user.id,
      action: `moderation_${action}`,
      targetType,
      targetId,
      ipAddress: req.ip,
    });
    res.json({ ok: true });
  })
);

/**
 * Audit Logs
 */
router.get(
  '/audit-logs',
  asyncHandler(async (_req, res) => {
    const logs = await query(
      `SELECT a.*, u.email AS actor_email
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.actor_id
       ORDER BY a.created_at DESC
       LIMIT 150`
    );
    res.json({ logs: logs.rows });
  })
);

export default router;
