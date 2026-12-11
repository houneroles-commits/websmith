import express from 'express';
import { z } from 'zod';
import { query, transaction } from '../db/index.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate, asyncHandler } from '../middleware/validate.js';
import { assertJobTransition } from '../utils/stateMachine.js';
import {
  createEscrowPaymentIntent,
  transferToDeveloper,
  constructWebhookEvent,
} from '../services/stripeService.js';
import { notifyUser, recordJobEvent, postSystemMessage } from '../services/notifications.js';
import { healthMetrics } from '../middleware/security.js';
import { env } from '../config/env.js';

const router = express.Router();

/**
 * Validate a coupon code and compute discount for a given contract/job amount
 */
async function evaluateCoupon(code, userId, categoryId, baseAmountCents) {
  if (!code) return { coupon: null, discountCents: 0 };
  const cRes = await query(`SELECT * FROM coupons WHERE UPPER(code) = UPPER($1)`, [code.trim()]);
  if (cRes.rows.length === 0) {
    throw Object.assign(new Error('Coupon code not found'), { statusCode: 404 });
  }
  const coupon = cRes.rows[0];
  if (!coupon.active) {
    throw Object.assign(new Error('Coupon is inactive'), { statusCode: 400 });
  }
  if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
    throw Object.assign(new Error('Coupon has expired'), { statusCode: 400 });
  }
  if (coupon.max_uses && coupon.uses_count >= coupon.max_uses) {
    throw Object.assign(new Error('Coupon usage limit reached'), { statusCode: 400 });
  }
  if (coupon.restricted_user_id && coupon.restricted_user_id !== userId) {
    throw Object.assign(new Error('Coupon is not valid for this account'), { statusCode: 403 });
  }
  if (coupon.category_id && categoryId && coupon.category_id !== categoryId) {
    throw Object.assign(new Error('Coupon does not apply to this project category'), { statusCode: 400 });
  }
  if (baseAmountCents < coupon.min_order_cents) {
    throw Object.assign(new Error('Order amount does not meet coupon minimum'), { statusCode: 400 });
  }

  let discountCents = 0;
  if (coupon.discount_type === 'percent') {
    discountCents = Math.round((baseAmountCents * coupon.discount_value) / 100);
  } else {
    discountCents = Math.min(baseAmountCents, coupon.discount_value);
  }
  return { coupon, discountCents };
}

router.post(
  '/quote',
  authenticate,
  requireRole('client'),
  validate(
    z.object({
      jobId: z.string().uuid(),
      couponCode: z.string().optional().default(''),
    })
  ),
  asyncHandler(async (req, res) => {
    const { jobId, couponCode } = req.body;
    const jobRes = await query(`SELECT * FROM jobs WHERE id = $1`, [jobId]);
    if (jobRes.rows.length === 0) return res.status(404).json({ error: 'Job not found' });
    const job = jobRes.rows[0];

    const contractRes = await query(`SELECT * FROM contracts WHERE job_id = $1`, [jobId]);
    if (contractRes.rows.length === 0) {
      return res.status(404).json({ error: 'Contract not found. Hire a developer first.' });
    }
    const contract = contractRes.rows[0];

    const baseAmountCents = contract.agreed_amount_cents;
    const { coupon, discountCents } = await evaluateCoupon(
      couponCode,
      req.user.id,
      job.category_id,
      baseAmountCents
    );

    const subtotalCents = Math.max(0, baseAmountCents - discountCents);
    const platformFeeCents = Math.round((baseAmountCents * contract.platform_fee_bps) / 10000);
    const taxCents = Math.round((subtotalCents * env.taxRateBps) / 10000);
    const totalCents = subtotalCents + taxCents;

    res.json({
      currency: contract.currency,
      baseAmountCents,
      discountCents,
      couponCode: coupon?.code || null,
      platformFeeBps: contract.platform_fee_bps,
      platformFeeCents,
      taxCents,
      totalCents,
    });
  })
);

/**
 * Fund Escrow via Stripe (or simulation)
 */
router.post(
  '/fund-escrow',
  authenticate,
  requireRole('client'),
  validate(
    z.object({
      jobId: z.string().uuid(),
      couponCode: z.string().optional().default(''),
      cardLast4: z.string().max(4).optional().default('4242'),
      cardBrand: z.string().max(20).optional().default('Visa'),
    })
  ),
  asyncHandler(async (req, res) => {
    const { jobId, couponCode, cardLast4, cardBrand } = req.body;

    const jobRes = await query(`SELECT * FROM jobs WHERE id = $1`, [jobId]);
    if (jobRes.rows.length === 0) return res.status(404).json({ error: 'Job not found' });
    const job = jobRes.rows[0];
    if (job.client_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });

    const contractRes = await query(`SELECT * FROM contracts WHERE job_id = $1`, [jobId]);
    if (contractRes.rows.length === 0) {
      return res.status(400).json({ error: 'No contract found for this job' });
    }
    const contract = contractRes.rows[0];
    if (contract.status === 'active') {
      return res.status(409).json({ error: 'Escrow is already funded for this project' });
    }

    assertJobTransition(job.status, 'in_progress');

    const baseAmountCents = contract.agreed_amount_cents;
    const { coupon, discountCents } = await evaluateCoupon(
      couponCode,
      req.user.id,
      job.category_id,
      baseAmountCents
    );

    const subtotalCents = Math.max(0, baseAmountCents - discountCents);
    const feeCents = Math.round((baseAmountCents * contract.platform_fee_bps) / 10000);
    const taxCents = Math.round((subtotalCents * env.taxRateBps) / 10000);
    const totalCents = subtotalCents + taxCents;

    const intent = await createEscrowPaymentIntent({
      amountCents: totalCents,
      currency: contract.currency,
      metadata: { jobId: job.id, contractId: contract.id, clientId: req.user.id },
    });

    const receiptNumber = `RCP-${Date.now().toString().slice(-6)}-${job.id.slice(0, 4).toUpperCase()}`;

    const payment = await transaction(async (tx) => {
      const pRes = await tx.query(
        `INSERT INTO payments (
           user_id, contract_id, job_id, amount_cents, discount_cents, tax_cents, fee_cents,
           total_cents, currency, coupon_id, stripe_payment_intent_id, receipt_number, status
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'succeeded')
         RETURNING *`,
        [
          req.user.id,
          contract.id,
          job.id,
          baseAmountCents,
          discountCents,
          taxCents,
          feeCents,
          totalCents,
          contract.currency,
          coupon?.id || null,
          intent.paymentIntentId,
          receiptNumber,
        ]
      );
      const createdPayment = pRes.rows[0];

      if (coupon) {
        await tx.query(`UPDATE coupons SET uses_count = uses_count + 1 WHERE id = $1`, [coupon.id]);
        await tx.query(
          `INSERT INTO coupon_redemptions (coupon_id, user_id, payment_id, discount_cents)
           VALUES ($1, $2, $3, $4)`,
          [coupon.id, req.user.id, createdPayment.id, discountCents]
        );
      }

      await tx.query(
        `INSERT INTO escrow_transactions (contract_id, job_id, type, amount_cents, currency, status, stripe_payment_intent_id, notes)
         VALUES ($1, $2, 'fund', $3, $4, 'completed', $5, 'Escrow funded by client')`,
        [contract.id, job.id, baseAmountCents, contract.currency, intent.paymentIntentId]
      );

      await tx.query(
        `UPDATE contracts SET status = 'active', started_at = NOW(), updated_at = NOW() WHERE id = $1`,
        [contract.id]
      );
      await tx.query(
        `UPDATE jobs SET status = 'in_progress', updated_at = NOW() WHERE id = $1`,
        [job.id]
      );
      await tx.query(
        `UPDATE job_milestones SET status = 'funded' WHERE job_id = $1 AND status = 'pending'`,
        [job.id]
      );
      await tx.query(
        `UPDATE client_profiles
         SET default_payment_method_last4 = $2, default_payment_method_brand = $3, updated_at = NOW()
         WHERE user_id = $1`,
        [req.user.id, cardLast4, cardBrand]
      );

      return createdPayment;
    });

    await notifyUser({
      userId: contract.developer_id,
      type: 'funded',
      title: 'Escrow funded — project started!',
      body: `Client funded escrow for "${job.title}". You can begin work now.`,
      link: `/developer/jobs/${job.id}`,
    });

    await recordJobEvent({
      jobId: job.id,
      actorId: req.user.id,
      eventType: 'escrow_funded',
      summary: 'Escrow funded — project moved to In Progress',
      metadata: { receiptNumber, totalCents, currency: contract.currency },
    });

    await postSystemMessage({
      jobId: job.id,
      body: `Client funded escrow (${receiptNumber}). Project is now In Progress.`,
    });

    res.status(201).json({
      payment,
      clientSecret: intent.clientSecret,
      mode: intent.mode,
    });
  })
);

/**
 * Partial Milestone Release
 */
router.post(
  '/milestones/:milestoneId/release',
  authenticate,
  requireRole('client'),
  asyncHandler(async (req, res) => {
    const mRes = await query(`SELECT * FROM job_milestones WHERE id = $1`, [req.params.milestoneId]);
    if (mRes.rows.length === 0) return res.status(404).json({ error: 'Milestone not found' });
    const milestone = mRes.rows[0];

    const jobRes = await query(`SELECT * FROM jobs WHERE id = $1`, [milestone.job_id]);
    const job = jobRes.rows[0];
    if (job.client_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
    if (milestone.status === 'approved') {
      return res.status(409).json({ error: 'Milestone already released' });
    }

    const contractRes = await query(`SELECT * FROM contracts WHERE job_id = $1`, [job.id]);
    const contract = contractRes.rows[0];
    if (!contract || contract.status !== 'active') {
      return res.status(409).json({ error: 'Contract escrow is not active' });
    }

    const devProf = await query(
      `SELECT stripe_account_id FROM developer_profiles WHERE user_id = $1`,
      [contract.developer_id]
    );
    const feeCents = Math.round((milestone.amount_cents * contract.platform_fee_bps) / 10000);
    const netCents = milestone.amount_cents - feeCents;

    const transfer = await transferToDeveloper({
      amountCents: netCents,
      currency: contract.currency,
      destinationAccountId: devProf.rows[0]?.stripe_account_id,
      metadata: { jobId: job.id, milestoneId: milestone.id },
    });

    const payout = await transaction(async (tx) => {
      await tx.query(`UPDATE job_milestones SET status = 'approved' WHERE id = $1`, [milestone.id]);
      await tx.query(
        `INSERT INTO escrow_transactions (contract_id, job_id, milestone_id, type, amount_cents, currency, status, stripe_transfer_id, notes)
         VALUES ($1, $2, $3, 'release', $4, $5, 'completed', $6, $7)`,
        [
          contract.id,
          job.id,
          milestone.id,
          netCents,
          contract.currency,
          transfer.transferId,
          `Milestone "${milestone.title}" released`,
        ]
      );

      const statementNo = `STM-MS-${Date.now().toString().slice(-6)}`;
      const pRes = await tx.query(
        `INSERT INTO payouts (developer_id, contract_id, job_id, amount_cents, currency, stripe_transfer_id, status, statement_number)
         VALUES ($1, $2, $3, $4, $5, $6, 'paid', $7)
         RETURNING *`,
        [
          contract.developer_id,
          contract.id,
          job.id,
          netCents,
          contract.currency,
          transfer.transferId,
          statementNo,
        ]
      );
      return pRes.rows[0];
    });

    await notifyUser({
      userId: contract.developer_id,
      type: 'milestone_paid',
      title: 'Milestone payment released',
      body: `Milestone "${milestone.title}" on "${job.title}" was approved and paid.`,
      link: `/developer/payments`,
    });

    res.json({ milestoneId: milestone.id, payout });
  })
);

/**
 * Client payment history & receipts
 */
router.get(
  '/client/history',
  authenticate,
  requireRole('client'),
  asyncHandler(async (req, res) => {
    const payments = await query(
      `SELECT p.*, j.title AS job_title
       FROM payments p
       JOIN jobs j ON j.id = p.job_id
       WHERE p.user_id = $1
       ORDER BY p.created_at DESC`,
      [req.user.id]
    );
    res.json({ payments: payments.rows });
  })
);

/**
 * Developer earnings summary (earned, in-escrow, available, withdrawn) & payout history
 */
router.get(
  '/developer/summary',
  authenticate,
  requireRole('developer'),
  asyncHandler(async (req, res) => {
    const [payoutsRes, escrowRes] = await Promise.all([
      query(
        `SELECT p.*, j.title AS job_title
         FROM payouts p
         LEFT JOIN jobs j ON j.id = p.job_id
         WHERE p.developer_id = $1
         ORDER BY p.created_at DESC`,
        [req.user.id]
      ),
      query(
        `SELECT COALESCE(SUM(agreed_amount_cents), 0)::int AS gross_escrow
         FROM contracts
         WHERE developer_id = $1 AND status IN ('active', 'disputed')`,
        [req.user.id]
      ),
    ]);

    const payouts = payoutsRes.rows;
    const totalWithdrawnCents = payouts
      .filter((p) => p.status === 'paid')
      .reduce((acc, p) => acc + p.amount_cents, 0);
    const availableCents = payouts
      .filter((p) => p.status === 'pending')
      .reduce((acc, p) => acc + p.amount_cents, 0);
    const inEscrowCents = Math.round((escrowRes.rows[0]?.gross_escrow || 0) * 0.9);

    res.json({
      earnedCents: totalWithdrawnCents + availableCents,
      inEscrowCents,
      availableCents,
      withdrawnCents: totalWithdrawnCents,
      payouts,
    });
  })
);

/**
 * Idempotent & Verified Stripe Webhook Handler
 */
router.post(
  '/webhook',
  express.raw({ type: 'application/json' }),
  asyncHandler(async (req, res) => {
    const signature = req.headers['stripe-signature'];
    let event;
    try {
      event = constructWebhookEvent(req.body, signature);
    } catch (err) {
      healthMetrics.webhookStatus = 'degraded';
      return res.status(400).json({ error: `Webhook signature verification failed: ${err.message}` });
    }

    const eventId = event.id || `evt_${Date.now()}`;
    const existing = await query(`SELECT id FROM webhook_events WHERE stripe_event_id = $1`, [
      eventId,
    ]);
    if (existing.rows.length > 0) {
      return res.json({ received: true, deduplicated: true });
    }

    await query(
      `INSERT INTO webhook_events (stripe_event_id, event_type, payload)
       VALUES ($1, $2, $3::jsonb)`,
      [eventId, event.type || 'unknown', JSON.stringify(event)]
    );

    if (event.type === 'payment_intent.payment_failed') {
      healthMetrics.failedPayments += 1;
    }

    healthMetrics.lastWebhookAt = new Date().toISOString();
    healthMetrics.webhookStatus = 'healthy';
    res.json({ received: true });
  })
);

export default router;
