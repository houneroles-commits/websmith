import express from 'express';
import { z } from 'zod';
import { query, transaction } from '../db/index.js';
import {
  authenticate,
  optionalAuth,
  requireRole,
  requireApprovedDeveloper,
} from '../middleware/auth.js';
import { validate, asyncHandler } from '../middleware/validate.js';
import { assertJobTransition } from '../utils/stateMachine.js';
import { notifyUser, recordJobEvent, postSystemMessage } from '../services/notifications.js';
import { broadcastGlobal } from '../ws/hub.js';
import { transferToDeveloper } from '../services/stripeService.js';
import { recalculateDeveloperReputation } from '../utils/reputation.js';
import { env } from '../config/env.js';

const router = express.Router();

const createJobSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(160),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(8000),
  projectType: z.enum([
    'landing_page',
    'ecommerce',
    'web_app',
    'redesign',
    'cms_site',
    'portfolio',
    'seo_setup',
  ]),
  categoryId: z.string().uuid().optional().nullable(),
  budgetType: z.enum(['fixed', 'range']).default('fixed'),
  budgetMinCents: z.number().int().min(1000, 'Minimum budget is $10'),
  budgetMaxCents: z.number().int().min(1000, 'Maximum budget is $10'),
  currency: z.string().length(3).default('USD'),
  deadline: z.string().min(4),
  referenceLinks: z.array(z.string()).max(10).optional().default([]),
  attachments: z.array(z.any()).max(10).optional().default([]),
  skills: z.array(z.string()).max(20).optional().default([]),
  status: z.enum(['draft', 'open']).default('open'),
  revisionLimit: z.number().int().min(1).max(10).default(3),
  milestones: z
    .array(
      z.object({
        title: z.string().min(2).max(120),
        description: z.string().max(500).optional().default(''),
        amountCents: z.number().int().min(1000),
        dueDate: z.string().optional().nullable(),
      })
    )
    .max(10)
    .optional()
    .default([]),
});

/**
 * List & filter jobs (supports full-text search, status, projectType, skills, budget, sorting)
 */
router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const {
      q,
      status,
      projectType,
      categoryId,
      skill,
      minBudget,
      maxBudget,
      deadlineBefore,
      sort = 'newest',
      mine,
      page = '1',
      limit = '12',
    } = req.query;

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(50, Math.max(1, Number(limit) || 12));
    const offset = (pageNum - 1) * limitNum;

    const conditions = [];
    const params = [];
    let idx = 1;

    if (!req.user || req.user.role !== 'admin') {
      conditions.push(`j.hidden_by_admin = FALSE`);
    }

    if (mine === 'true' && req.user) {
      if (req.user.role === 'client') {
        conditions.push(`j.client_id = $${idx++}`);
        params.push(req.user.id);
      } else if (req.user.role === 'developer') {
        conditions.push(
          `(j.hired_developer_id = $${idx} OR EXISTS (SELECT 1 FROM applications a WHERE a.job_id = j.id AND a.developer_id = $${idx}))`
        );
        params.push(req.user.id);
        idx++;
      }
    } else if (status) {
      conditions.push(`j.status = $${idx++}`);
      params.push(status);
    } else if (!req.user || req.user.role !== 'admin') {
      // Public browse defaults to open jobs unless viewing own
      conditions.push(`j.status = 'open'`);
    }

    if (status && mine === 'true') {
      conditions.push(`j.status = $${idx++}`);
      params.push(status);
    }

    if (projectType) {
      conditions.push(`j.project_type = $${idx++}`);
      params.push(projectType);
    }

    if (categoryId) {
      conditions.push(`j.category_id = $${idx++}`);
      params.push(categoryId);
    }

    if (minBudget) {
      conditions.push(`j.budget_max_cents >= $${idx++}`);
      params.push(Number(minBudget));
    }

    if (maxBudget) {
      conditions.push(`j.budget_min_cents <= $${idx++}`);
      params.push(Number(maxBudget));
    }

    if (deadlineBefore) {
      conditions.push(`j.deadline <= $${idx++}`);
      params.push(deadlineBefore);
    }

    if (q) {
      conditions.push(
        `(j.search_vector @@ plainto_tsquery('english', $${idx}) OR j.title ILIKE $${idx + 1} OR j.description ILIKE $${idx + 1})`
      );
      params.push(q, `%${q}%`);
      idx += 2;
    }

    if (skill) {
      conditions.push(
        `EXISTS (SELECT 1 FROM job_skills js JOIN skills s ON s.id = js.skill_id WHERE js.job_id = j.id AND (s.slug = $${idx} OR s.name ILIKE $${idx + 1}))`
      );
      params.push(skill.toLowerCase(), `%${skill}%`);
      idx += 2;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    let orderBy = 'j.created_at DESC';
    if (sort === 'budget_desc') orderBy = 'j.budget_max_cents DESC';
    else if (sort === 'budget_asc') orderBy = 'j.budget_min_cents ASC';
    else if (sort === 'deadline_asc') orderBy = 'j.deadline ASC';

    const countRes = await query(
      `SELECT COUNT(*)::int AS total FROM jobs j ${whereClause}`,
      params
    );
    const total = countRes.rows[0]?.total || 0;

    const sql = `
      SELECT j.*,
             cp.full_name AS client_name,
             cp.company_name AS client_company,
             cp.country AS client_country,
             c.name AS category_name,
             (SELECT COUNT(*)::int FROM applications a WHERE a.job_id = j.id) AS applicant_count,
             COALESCE(
               (SELECT json_agg(s.name) FROM job_skills js JOIN skills s ON s.id = js.skill_id WHERE js.job_id = j.id),
               '[]'::json
             ) AS skills
      FROM jobs j
      LEFT JOIN client_profiles cp ON cp.user_id = j.client_id
      LEFT JOIN categories c ON c.id = j.category_id
      ${whereClause}
      ORDER BY ${orderBy}
      LIMIT ${limitNum} OFFSET ${offset}
    `;

    const result = await query(sql, params);
    res.json({
      jobs: result.rows,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    });
  })
);

/**
 * Client Home: Newest applicants across client's jobs
 */
router.get(
  '/client/recent-applicants',
  authenticate,
  requireRole('client'),
  asyncHandler(async (req, res) => {
    const rows = await query(
      `SELECT a.*, j.title AS job_title, dp.full_name AS developer_name, dp.headline, dp.avg_rating, dp.avatar_url
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       JOIN developer_profiles dp ON dp.user_id = a.developer_id
       WHERE j.client_id = $1
       ORDER BY a.created_at DESC
       LIMIT 10`,
      [req.user.id]
    );
    res.json({ applicants: rows.rows });
  })
);

/**
 * Developer Home: Recommended open jobs matched by developer's skills
 */
router.get(
  '/developer/recommended',
  authenticate,
  requireRole('developer'),
  asyncHandler(async (req, res) => {
    const rows = await query(
      `SELECT j.*,
              cp.full_name AS client_name,
              cp.company_name AS client_company,
              cp.country AS client_country,
              (SELECT COUNT(*)::int FROM developer_skills ds
               JOIN job_skills js ON js.skill_id = ds.skill_id
               WHERE ds.developer_id = $1 AND js.job_id = j.id) AS skill_match_count,
              COALESCE(
                (SELECT json_agg(s.name) FROM job_skills js JOIN skills s ON s.id = js.skill_id WHERE js.job_id = j.id),
                '[]'::json
              ) AS skills
       FROM jobs j
       LEFT JOIN client_profiles cp ON cp.user_id = j.client_id
       WHERE j.status = 'open' AND j.hidden_by_admin = FALSE
       ORDER BY skill_match_count DESC, j.created_at DESC
       LIMIT 12`,
      [req.user.id]
    );
    res.json({ jobs: rows.rows });
  })
);

/**
 * Real-time "list of jobs updated" feed
 */
router.get(
  '/feed',
  asyncHandler(async (_req, res) => {
    const feed = await query(
      `SELECT je.*, j.title AS job_title, j.status AS job_status, j.currency, j.budget_max_cents
       FROM job_events je
       JOIN jobs j ON j.id = je.job_id
       ORDER BY je.created_at DESC
       LIMIT 30`
    );
    res.json({ feed: feed.rows });
  })
);

/**
 * Developer's application tracker
 */
router.get(
  '/developer/applications',
  authenticate,
  requireRole('developer'),
  asyncHandler(async (req, res) => {
    const apps = await query(
      `SELECT a.*,
              j.title AS job_title,
              j.status AS job_status,
              j.project_type,
              j.deadline,
              cp.full_name AS client_name,
              cp.company_name AS client_company
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       LEFT JOIN client_profiles cp ON cp.user_id = j.client_id
       WHERE a.developer_id = $1
       ORDER BY a.created_at DESC`,
      [req.user.id]
    );
    res.json({ applications: apps.rows });
  })
);

/**
 * Full Job Detail (with milestones, applications, deliverables, revisions, contract, dispute, timeline)
 */
router.get(
  '/:id',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const jobRes = await query(
      `SELECT j.*,
              cp.full_name AS client_name,
              cp.company_name AS client_company,
              cp.country AS client_country,
              cp.avatar_url AS client_avatar,
              cu.timezone AS client_timezone,
              dp.full_name AS developer_name,
              dp.headline AS developer_headline,
              dp.avatar_url AS developer_avatar,
              dp.avg_rating AS developer_rating,
              dp.reputation_score AS developer_reputation,
              du.timezone AS developer_timezone,
              c.name AS category_name,
              COALESCE(
                (SELECT json_agg(s.name) FROM job_skills js JOIN skills s ON s.id = js.skill_id WHERE js.job_id = j.id),
                '[]'::json
              ) AS skills
       FROM jobs j
       LEFT JOIN client_profiles cp ON cp.user_id = j.client_id
       LEFT JOIN users cu ON cu.id = j.client_id
       LEFT JOIN developer_profiles dp ON dp.user_id = j.hired_developer_id
       LEFT JOIN users du ON du.id = j.hired_developer_id
       LEFT JOIN categories c ON c.id = j.category_id
       WHERE j.id = $1`,
      [req.params.id]
    );

    if (jobRes.rows.length === 0) {
      return res.status(404).json({ error: 'Job not found' });
    }
    const job = jobRes.rows[0];

    const [milestones, events, deliverables, revisions, ratings, contractRes, disputeRes] =
      await Promise.all([
        query(`SELECT * FROM job_milestones WHERE job_id = $1 ORDER BY sort_order ASC`, [job.id]),
        query(`SELECT * FROM job_events WHERE job_id = $1 ORDER BY created_at DESC`, [job.id]),
        query(`SELECT * FROM deliverables WHERE job_id = $1 ORDER BY submitted_at DESC`, [job.id]),
        query(`SELECT * FROM revisions WHERE job_id = $1 ORDER BY round_number DESC`, [job.id]),
        query(
          `SELECT r.*, COALESCE(cp.full_name, dp.full_name, u.email) AS rater_name
           FROM ratings r
           JOIN users u ON u.id = r.rater_id
           LEFT JOIN client_profiles cp ON cp.user_id = r.rater_id
           LEFT JOIN developer_profiles dp ON dp.user_id = r.rater_id
           WHERE r.job_id = $1 AND r.moderated_hidden = FALSE`,
          [job.id]
        ),
        query(`SELECT * FROM contracts WHERE job_id = $1`, [job.id]),
        query(`SELECT * FROM disputes WHERE job_id = $1 ORDER BY created_at DESC LIMIT 1`, [job.id]),
      ]);

    let applications = [];
    const isOwnerOrAdmin =
      req.user && (req.user.id === job.client_id || req.user.role === 'admin');
    if (isOwnerOrAdmin) {
      const appRes = await query(
        `SELECT a.*,
                dp.full_name AS developer_name,
                dp.headline,
                dp.country,
                dp.avatar_url,
                dp.hourly_rate_cents,
                dp.avg_rating,
                dp.total_reviews,
                dp.reputation_score,
                dp.trust_badges,
                dp.portfolio_links,
                u.timezone AS developer_timezone,
                COALESCE(
                  (SELECT json_agg(s.name) FROM developer_skills ds JOIN skills s ON s.id = ds.skill_id WHERE ds.developer_id = a.developer_id),
                  '[]'::json
                ) AS skills
         FROM applications a
         JOIN developer_profiles dp ON dp.user_id = a.developer_id
         JOIN users u ON u.id = a.developer_id
         WHERE a.job_id = $1
         ORDER BY a.created_at DESC`,
        [job.id]
      );
      applications = appRes.rows;
    } else if (req.user && req.user.role === 'developer') {
      const myApp = await query(
        `SELECT * FROM applications WHERE job_id = $1 AND developer_id = $2`,
        [job.id, req.user.id]
      );
      applications = myApp.rows;
    }

    let conversationId = null;
    if (req.user) {
      const convRes = await query(
        `SELECT id FROM conversations WHERE job_id = $1 AND (client_id = $2 OR developer_id = $2) LIMIT 1`,
        [job.id, req.user.id]
      );
      conversationId = convRes.rows[0]?.id || null;
    }

    res.json({
      job,
      milestones: milestones.rows,
      applications,
      deliverables: deliverables.rows,
      revisions: revisions.rows,
      ratings: ratings.rows,
      contract: contractRes.rows[0] || null,
      dispute: disputeRes.rows[0] || null,
      events: events.rows,
      conversationId,
    });
  })
);

/**
 * Client posts a new job
 */
router.post(
  '/',
  authenticate,
  requireRole('client'),
  validate(createJobSchema),
  asyncHandler(async (req, res) => {
    const data = req.body;
    if (data.budgetMaxCents < data.budgetMinCents) {
      return res.status(400).json({ error: 'Max budget must be >= min budget' });
    }

    const slug = `${data.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60)}`;

    const job = await transaction(async (tx) => {
      const inserted = await tx.query(
        `INSERT INTO jobs (
           client_id, category_id, title, slug, description, project_type,
           budget_type, budget_min_cents, budget_max_cents, currency,
           deadline, reference_links, attachments, status, revision_limit
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13::jsonb,$14,$15)
         RETURNING *`,
        [
          req.user.id,
          data.categoryId || null,
          data.title,
          slug,
          data.description,
          data.projectType,
          data.budgetType,
          data.budgetMinCents,
          data.budgetMaxCents,
          data.currency.toUpperCase(),
          data.deadline,
          JSON.stringify(data.referenceLinks),
          JSON.stringify(data.attachments),
          data.status,
          data.revisionLimit,
        ]
      );
      const created = inserted.rows[0];

      for (const skillName of data.skills) {
        const clean = skillName.trim();
        if (!clean) continue;
        const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const sRes = await tx.query(
          `INSERT INTO skills (name, slug) VALUES ($1, $2)
           ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
          [clean, slug]
        );
        await tx.query(
          `INSERT INTO job_skills (job_id, skill_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [created.id, sRes.rows[0].id]
        );
      }

      for (let i = 0; i < data.milestones.length; i++) {
        const m = data.milestones[i];
        await tx.query(
          `INSERT INTO job_milestones (job_id, title, description, amount_cents, due_date, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [created.id, m.title, m.description || '', m.amountCents, m.dueDate || null, i + 1]
        );
      }

      return created;
    });

    await recordJobEvent({
      jobId: job.id,
      actorId: req.user.id,
      eventType: job.status === 'open' ? 'job_published' : 'job_drafted',
      summary: job.status === 'open' ? `Project "${job.title}" published to marketplace` : `Draft "${job.title}" saved`,
    });

    if (job.status === 'open') {
      broadcastGlobal({
        event: 'job_created',
        data: { ...job, skills: data.skills, applicant_count: 0 },
      });
    }

    res.status(201).json({ job });
  })
);

/**
 * Client deletes a draft or open job (only if no active contract)
 */
router.delete(
  '/:id',
  authenticate,
  requireRole('client', 'admin'),
  asyncHandler(async (req, res) => {
    const jobRes = await query(`SELECT * FROM jobs WHERE id = $1`, [req.params.id]);
    if (jobRes.rows.length === 0) return res.status(404).json({ error: 'Job not found' });
    const job = jobRes.rows[0];
    if (req.user.role !== 'admin' && job.client_id !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    if (!['draft', 'open', 'cancelled'].includes(job.status)) {
      return res.status(409).json({ error: 'Cannot delete a job with an active contract' });
    }
    await query(`DELETE FROM jobs WHERE id = $1`, [job.id]);
    res.json({ deleted: true });
  })
);

/**
 * Client updates job or transitions draft -> open or cancels
 */
router.put(
  '/:id',
  authenticate,
  requireRole('client', 'admin'),
  asyncHandler(async (req, res) => {
    const jobRes = await query(`SELECT * FROM jobs WHERE id = $1`, [req.params.id]);
    if (jobRes.rows.length === 0) return res.status(404).json({ error: 'Job not found' });
    const job = jobRes.rows[0];

    if (req.user.role !== 'admin' && job.client_id !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const nextStatus = req.body.status || job.status;
    assertJobTransition(job.status, nextStatus);

    const updated = await query(
      `UPDATE jobs
       SET title = COALESCE($2, title),
           description = COALESCE($3, description),
           status = $4,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [job.id, req.body.title || null, req.body.description || null, nextStatus]
    );

    if (nextStatus !== job.status) {
      await recordJobEvent({
        jobId: job.id,
        actorId: req.user.id,
        eventType: `status_${nextStatus}`,
        summary: `Project status changed from ${job.status} to ${nextStatus}`,
      });
    }

    res.json({ job: updated.rows[0] });
  })
);

/**
 * Approved Developer applies to an open job
 */
router.post(
  '/:id/apply',
  authenticate,
  requireApprovedDeveloper,
  validate(
    z.object({
      coverMessage: z.string().min(20).max(4000),
      proposedPriceCents: z.number().int().min(5000),
      currency: z.string().length(3).default('USD'),
      estimatedDays: z.number().int().min(1).max(365),
      portfolioItems: z.array(z.any()).max(6).optional().default([]),
      milestones: z.array(z.any()).max(10).optional().default([]),
    })
  ),
  asyncHandler(async (req, res) => {
    const jobRes = await query(`SELECT * FROM jobs WHERE id = $1`, [req.params.id]);
    if (jobRes.rows.length === 0) return res.status(404).json({ error: 'Job not found' });
    const job = jobRes.rows[0];

    if (!['open', 'in_review'].includes(job.status)) {
      return res.status(409).json({ error: 'This job is no longer accepting applications' });
    }

    const { coverMessage, proposedPriceCents, currency, estimatedDays, portfolioItems, milestones } =
      req.body;

    const appRes = await query(
      `INSERT INTO applications (job_id, developer_id, cover_message, proposed_price_cents, currency, estimated_days, portfolio_items, milestones)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb)
       RETURNING *`,
      [
        job.id,
        req.user.id,
        coverMessage,
        proposedPriceCents,
        currency.toUpperCase(),
        estimatedDays,
        JSON.stringify(portfolioItems),
        JSON.stringify(milestones),
      ]
    );

    await notifyUser({
      userId: job.client_id,
      type: 'new_applicant',
      title: 'New proposal received',
      body: `A vetted developer applied to "${job.title}".`,
      link: `/client/jobs/${job.id}`,
    });

    await recordJobEvent({
      jobId: job.id,
      actorId: req.user.id,
      eventType: 'application_submitted',
      summary: 'New developer proposal submitted',
    });

    res.status(201).json({ application: appRes.rows[0] });
  })
);

/**
 * Client shortlists, rejects, or accepts (hires) an applicant
 */
router.patch(
  '/:id/applications/:appId',
  authenticate,
  requireRole('client'),
  validate(z.object({ action: z.enum(['shortlist', 'reject', 'accept']) })),
  asyncHandler(async (req, res) => {
    const { action } = req.body;
    const jobRes = await query(`SELECT * FROM jobs WHERE id = $1`, [req.params.id]);
    if (jobRes.rows.length === 0) return res.status(404).json({ error: 'Job not found' });
    const job = jobRes.rows[0];
    if (job.client_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });

    const appRes = await query(`SELECT * FROM applications WHERE id = $1 AND job_id = $2`, [
      req.params.appId,
      job.id,
    ]);
    if (appRes.rows.length === 0) return res.status(404).json({ error: 'Application not found' });
    const application = appRes.rows[0];

    if (action === 'shortlist') {
      assertJobTransition(job.status, 'in_review');
      await transaction(async (tx) => {
        await tx.query(`UPDATE applications SET status = 'shortlisted', updated_at = NOW() WHERE id = $1`, [
          application.id,
        ]);
        await tx.query(`UPDATE jobs SET status = 'in_review', updated_at = NOW() WHERE id = $1`, [job.id]);
        await tx.query(
          `INSERT INTO conversations (job_id, client_id, developer_id)
           VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
          [job.id, job.client_id, application.developer_id]
        );
      });

      await notifyUser({
        userId: application.developer_id,
        type: 'shortlisted',
        title: 'You were shortlisted!',
        body: `The client shortlisted your proposal for "${job.title}" and opened a chat.`,
        link: `/developer/jobs/${job.id}`,
      });

      return res.json({ status: 'shortlisted' });
    }

    if (action === 'reject') {
      await query(`UPDATE applications SET status = 'rejected', updated_at = NOW() WHERE id = $1`, [
        application.id,
      ]);
      await notifyUser({
        userId: application.developer_id,
        type: 'application_rejected',
        title: 'Application update',
        body: `Your proposal for "${job.title}" was not selected.`,
        link: `/developer/applications`,
      });
      return res.json({ status: 'rejected' });
    }

    // action === 'accept' (Hire developer, create contract pending escrow funding)
    assertJobTransition(job.status, 'in_review');

    const contract = await transaction(async (tx) => {
      await tx.query(`UPDATE applications SET status = 'accepted', updated_at = NOW() WHERE id = $1`, [
        application.id,
      ]);
      await tx.query(
        `UPDATE applications SET status = 'rejected', updated_at = NOW() WHERE job_id = $1 AND id <> $2 AND status IN ('pending', 'shortlisted')`,
        [job.id, application.id]
      );
      await tx.query(
        `UPDATE jobs SET hired_developer_id = $2, status = 'in_review', updated_at = NOW() WHERE id = $1`,
        [job.id, application.developer_id]
      );

      const cRes = await tx.query(
        `INSERT INTO contracts (job_id, client_id, developer_id, application_id, agreed_amount_cents, currency, platform_fee_bps, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending_funding')
         ON CONFLICT (job_id) DO UPDATE SET
           developer_id = EXCLUDED.developer_id,
           application_id = EXCLUDED.application_id,
           agreed_amount_cents = EXCLUDED.agreed_amount_cents,
           updated_at = NOW()
         RETURNING *`,
        [
          job.id,
          job.client_id,
          application.developer_id,
          application.id,
          application.proposed_price_cents,
          application.currency,
          env.platformCommissionBps,
        ]
      );

      await tx.query(
        `INSERT INTO conversations (job_id, client_id, developer_id)
         VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
        [job.id, job.client_id, application.developer_id]
      );

      return cRes.rows[0];
    });

    await notifyUser({
      userId: application.developer_id,
      type: 'hired',
      title: 'You have been hired!',
      body: `You were selected for "${job.title}". Waiting for client to fund escrow.`,
      link: `/developer/jobs/${job.id}`,
    });

    await recordJobEvent({
      jobId: job.id,
      actorId: req.user.id,
      eventType: 'developer_hired',
      summary: 'Developer hired — awaiting escrow funding',
      metadata: { contractId: contract.id },
    });

    await postSystemMessage({
      jobId: job.id,
      body: `Client hired developer for "${job.title}". Awaiting escrow funding.`,
    });

    res.json({ status: 'accepted', contract });
  })
);

/**
 * Hired developer submits delivery -> awaiting_approval
 */
router.post(
  '/:id/deliver',
  authenticate,
  requireRole('developer'),
  validate(
    z.object({
      previewUrl: z.string().max(500).optional().default(''),
      repoUrl: z.string().max(500).optional().default(''),
      notes: z.string().min(10).max(4000),
      files: z.array(z.any()).max(15).optional().default([]),
      milestoneId: z.string().uuid().optional().nullable(),
    })
  ),
  asyncHandler(async (req, res) => {
    const jobRes = await query(`SELECT * FROM jobs WHERE id = $1`, [req.params.id]);
    if (jobRes.rows.length === 0) return res.status(404).json({ error: 'Job not found' });
    const job = jobRes.rows[0];

    if (job.hired_developer_id !== req.user.id) {
      return res.status(403).json({ error: 'Only the hired developer can submit deliverables' });
    }

    assertJobTransition(job.status, 'awaiting_approval');
    const autoReleaseAt = new Date(Date.now() + env.autoReleaseDays * 24 * 60 * 60 * 1000);

    const deliverable = await transaction(async (tx) => {
      const dRes = await tx.query(
        `INSERT INTO deliverables (job_id, developer_id, milestone_id, preview_url, repo_url, notes, files)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
         RETURNING *`,
        [
          job.id,
          req.user.id,
          req.body.milestoneId || null,
          req.body.previewUrl,
          req.body.repoUrl,
          req.body.notes,
          JSON.stringify(req.body.files),
        ]
      );

      if (req.body.milestoneId) {
        await tx.query(`UPDATE job_milestones SET status = 'submitted' WHERE id = $1`, [
          req.body.milestoneId,
        ]);
      }

      await tx.query(
        `UPDATE jobs SET status = 'awaiting_approval', auto_release_at = $2, updated_at = NOW() WHERE id = $1`,
        [job.id, autoReleaseAt.toISOString()]
      );

      return dRes.rows[0];
    });

    await notifyUser({
      userId: job.client_id,
      type: 'delivered',
      title: 'Work submitted for review',
      body: `The developer submitted deliverables for "${job.title}". Please review and approve or request revisions.`,
      link: `/client/jobs/${job.id}/approve`,
    });

    await recordJobEvent({
      jobId: job.id,
      actorId: req.user.id,
      eventType: 'delivery_submitted',
      summary: 'Deliverables submitted — awaiting client approval',
      metadata: { deliverableId: deliverable.id, autoReleaseAt: autoReleaseAt.toISOString() },
    });

    await postSystemMessage({
      jobId: job.id,
      body: 'Developer submitted delivery for review. Status moved to Awaiting Approval.',
    });

    res.status(201).json({ deliverable });
  })
);

/**
 * Client requests revisions (bounded by job.revision_limit)
 */
router.post(
  '/:id/request-revision',
  authenticate,
  requireRole('client'),
  validate(
    z.object({
      notes: z.string().min(10).max(3000),
      deliverableId: z.string().uuid().optional().nullable(),
    })
  ),
  asyncHandler(async (req, res) => {
    const jobRes = await query(`SELECT * FROM jobs WHERE id = $1`, [req.params.id]);
    if (jobRes.rows.length === 0) return res.status(404).json({ error: 'Job not found' });
    const job = jobRes.rows[0];
    if (job.client_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });

    assertJobTransition(job.status, 'in_progress');
    if (job.revisions_used >= job.revision_limit) {
      return res.status(409).json({
        error: `Revision limit (${job.revision_limit}) reached. Please approve or open a dispute.`,
      });
    }

    const roundNumber = job.revisions_used + 1;
    const revision = await transaction(async (tx) => {
      const rRes = await tx.query(
        `INSERT INTO revisions (job_id, deliverable_id, requested_by, notes, round_number)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [job.id, req.body.deliverableId || null, req.user.id, req.body.notes, roundNumber]
      );
      await tx.query(
        `UPDATE jobs SET status = 'in_progress', revisions_used = $2, auto_release_at = NULL, updated_at = NOW() WHERE id = $1`,
        [job.id, roundNumber]
      );
      return rRes.rows[0];
    });

    await notifyUser({
      userId: job.hired_developer_id,
      type: 'revision_requested',
      title: `Revision requested (Round ${roundNumber}/${job.revision_limit})`,
      body: `Client requested changes on "${job.title}".`,
      link: `/developer/jobs/${job.id}`,
    });

    await recordJobEvent({
      jobId: job.id,
      actorId: req.user.id,
      eventType: 'revision_requested',
      summary: `Revision round ${roundNumber} requested by client`,
    });

    await postSystemMessage({
      jobId: job.id,
      body: `Client requested revision (Round ${roundNumber}/${job.revision_limit}): ${req.body.notes}`,
    });

    res.status(201).json({ revision });
  })
);

/**
 * Client approves delivery -> releases escrow funds & pays developer minus platform commission
 */
router.post(
  '/:id/approve',
  authenticate,
  requireRole('client'),
  asyncHandler(async (req, res) => {
    const jobRes = await query(`SELECT * FROM jobs WHERE id = $1`, [req.params.id]);
    if (jobRes.rows.length === 0) return res.status(404).json({ error: 'Job not found' });
    const job = jobRes.rows[0];
    if (job.client_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });

    assertJobTransition(job.status, 'completed');

    const contractRes = await query(`SELECT * FROM contracts WHERE job_id = $1`, [job.id]);
    if (contractRes.rows.length === 0) {
      return res.status(400).json({ error: 'Contract not found' });
    }
    const contract = contractRes.rows[0];
    if (contract.status !== 'active') {
      return res.status(409).json({ error: 'Escrow must be funded before approval' });
    }

    const devProf = await query(
      `SELECT stripe_account_id FROM developer_profiles WHERE user_id = $1`,
      [contract.developer_id]
    );
    const destinationAccountId = devProf.rows[0]?.stripe_account_id;

    const feeCents = Math.round((contract.agreed_amount_cents * contract.platform_fee_bps) / 10000);
    const netDeveloperCents = contract.agreed_amount_cents - feeCents;

    const transfer = await transferToDeveloper({
      amountCents: netDeveloperCents,
      currency: contract.currency,
      destinationAccountId,
      metadata: { jobId: job.id, contractId: contract.id },
    });

    const payout = await transaction(async (tx) => {
      await tx.query(
        `UPDATE jobs SET status = 'completed', auto_release_at = NULL, updated_at = NOW() WHERE id = $1`,
        [job.id]
      );
      await tx.query(
        `UPDATE contracts SET status = 'completed', completed_at = NOW(), updated_at = NOW() WHERE id = $1`,
        [contract.id]
      );
      await tx.query(
        `UPDATE job_milestones SET status = 'approved' WHERE job_id = $1 AND status IN ('funded', 'submitted')`,
        [job.id]
      );
      await tx.query(
        `INSERT INTO escrow_transactions (contract_id, job_id, type, amount_cents, currency, status, stripe_transfer_id, notes)
         VALUES ($1, $2, 'release', $3, $4, 'completed', $5, 'Client approved final delivery')`,
        [contract.id, job.id, netDeveloperCents, contract.currency, transfer.transferId]
      );
      await tx.query(
        `INSERT INTO escrow_transactions (contract_id, job_id, type, amount_cents, currency, status, notes)
         VALUES ($1, $2, 'fee', $3, $4, 'completed', 'Platform commission')`,
        [contract.id, job.id, feeCents, contract.currency]
      );

      const statementNo = `STM-${Date.now().toString().slice(-6)}-${contract.id.slice(0, 4).toUpperCase()}`;
      const pRes = await tx.query(
        `INSERT INTO payouts (developer_id, contract_id, job_id, amount_cents, currency, stripe_transfer_id, status, statement_number)
         VALUES ($1, $2, $3, $4, $5, $6, 'paid', $7)
         RETURNING *`,
        [
          contract.developer_id,
          contract.id,
          job.id,
          netDeveloperCents,
          contract.currency,
          transfer.transferId,
          statementNo,
        ]
      );
      return pRes.rows[0];
    });

    await recalculateDeveloperReputation(contract.developer_id);

    await notifyUser({
      userId: contract.developer_id,
      type: 'paid',
      title: 'Payment released!',
      body: `Client approved "${job.title}". Your payout has been dispatched.`,
      link: `/developer/payments`,
    });

    await recordJobEvent({
      jobId: job.id,
      actorId: req.user.id,
      eventType: 'approved_and_paid',
      summary: 'Work approved and escrow released to developer',
      metadata: { payoutId: payout.id, netDeveloperCents, feeCents },
    });

    await postSystemMessage({
      jobId: job.id,
      body: 'Client approved delivery and released escrow payment to developer.',
    });

    res.json({ status: 'completed', payout });
  })
);

/**
 * Raise a dispute (freezes escrow until admin rules)
 */
router.post(
  '/:id/dispute',
  authenticate,
  validate(
    z.object({
      reason: z.string().min(15).max(3000),
      evidence: z.array(z.string()).max(10).optional().default([]),
    })
  ),
  asyncHandler(async (req, res) => {
    const jobRes = await query(`SELECT * FROM jobs WHERE id = $1`, [req.params.id]);
    if (jobRes.rows.length === 0) return res.status(404).json({ error: 'Job not found' });
    const job = jobRes.rows[0];

    if (req.user.id !== job.client_id && req.user.id !== job.hired_developer_id) {
      return res.status(403).json({ error: 'Only project participants can raise a dispute' });
    }

    assertJobTransition(job.status, 'disputed');

    const contractRes = await query(`SELECT * FROM contracts WHERE job_id = $1`, [job.id]);
    if (contractRes.rows.length === 0 || contractRes.rows[0].status !== 'active') {
      return res.status(409).json({ error: 'Disputes can only be raised on funded active contracts' });
    }
    const contract = contractRes.rows[0];

    const dispute = await transaction(async (tx) => {
      const dRes = await tx.query(
        `INSERT INTO disputes (job_id, contract_id, raised_by, reason, evidence)
         VALUES ($1, $2, $3, $4, $5::jsonb)
         RETURNING *`,
        [job.id, contract.id, req.user.id, req.body.reason, JSON.stringify(req.body.evidence)]
      );
      await tx.query(`UPDATE jobs SET status = 'disputed', auto_release_at = NULL, updated_at = NOW() WHERE id = $1`, [
        job.id,
      ]);
      await tx.query(`UPDATE contracts SET status = 'disputed', updated_at = NOW() WHERE id = $1`, [
        contract.id,
      ]);
      return dRes.rows[0];
    });

    const counterparty = req.user.id === job.client_id ? job.hired_developer_id : job.client_id;
    await notifyUser({
      userId: counterparty,
      type: 'disputed',
      title: 'Dispute opened',
      body: `A dispute was raised on "${job.title}". Escrow funds are frozen pending admin review.`,
      link: `/${req.user.id === job.client_id ? 'developer' : 'client'}/jobs/${job.id}`,
    });

    await recordJobEvent({
      jobId: job.id,
      actorId: req.user.id,
      eventType: 'dispute_opened',
      summary: 'Dispute raised — escrow frozen for admin review',
    });

    res.status(201).json({ dispute });
  })
);

/**
 * Submit 1-5 star rating & review after completion
 */
router.post(
  '/:id/rate',
  authenticate,
  validate(
    z.object({
      score: z.number().int().min(1).max(5),
      reviewText: z.string().min(5).max(2000),
    })
  ),
  asyncHandler(async (req, res) => {
    const jobRes = await query(`SELECT * FROM jobs WHERE id = $1`, [req.params.id]);
    if (jobRes.rows.length === 0) return res.status(404).json({ error: 'Job not found' });
    const job = jobRes.rows[0];

    if (job.status !== 'completed') {
      return res.status(409).json({ error: 'Ratings can only be submitted after job completion' });
    }
    if (req.user.id !== job.client_id && req.user.id !== job.hired_developer_id) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const rateeId = req.user.id === job.client_id ? job.hired_developer_id : job.client_id;
    const ratingRes = await query(
      `INSERT INTO ratings (job_id, rater_id, ratee_id, score, review_text)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (job_id, rater_id) DO UPDATE SET score = EXCLUDED.score, review_text = EXCLUDED.review_text
       RETURNING *`,
      [job.id, req.user.id, rateeId, req.body.score, req.body.reviewText]
    );

    if (rateeId === job.hired_developer_id) {
      await recalculateDeveloperReputation(rateeId);
    }

    await recordJobEvent({
      jobId: job.id,
      actorId: req.user.id,
      eventType: 'rating_submitted',
      summary: `${req.body.score}-star review submitted`,
    });

    res.status(201).json({ rating: ratingRes.rows[0] });
  })
);

/**
 * Flag job for content moderation
 */
router.post(
  '/:id/flag',
  authenticate,
  validate(z.object({ reason: z.string().min(5).max(500) })),
  asyncHandler(async (req, res) => {
    await query(`UPDATE jobs SET flagged = TRUE, flag_reason = $2 WHERE id = $1`, [
      req.params.id,
      req.body.reason,
    ]);
    res.json({ message: 'Job flagged for moderation review' });
  })
);

export default router;
