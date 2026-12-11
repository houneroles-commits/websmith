import express from 'express';
import { query } from '../db/index.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/validate.js';
import { SUPPORTED_CURRENCIES } from '../utils/currency.js';

const router = express.Router();

router.get('/currencies', (_req, res) => {
  res.json({ currencies: Object.values(SUPPORTED_CURRENCIES) });
});

router.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    const cats = await query(`SELECT * FROM categories ORDER BY sort_order ASC, name ASC`);
    res.json({ categories: cats.rows });
  })
);

router.get(
  '/skills',
  asyncHandler(async (_req, res) => {
    const skills = await query(`SELECT * FROM skills ORDER BY name ASC`);
    res.json({ skills: skills.rows });
  })
);

router.get(
  '/developers',
  asyncHandler(async (_req, res) => {
    const devs = await query(
      `SELECT dp.*,
              u.timezone,
              COALESCE(
                (SELECT json_agg(s.name) FROM developer_skills ds JOIN skills s ON s.id = ds.skill_id WHERE ds.developer_id = dp.user_id),
                '[]'::json
              ) AS skills
       FROM developer_profiles dp
       JOIN users u ON u.id = dp.user_id
       WHERE dp.approval_status = 'approved' AND u.status = 'active'
       ORDER BY dp.reputation_score DESC, dp.avg_rating DESC
       LIMIT 50`
    );
    res.json({ developers: devs.rows });
  })
);

router.get(
  '/developers/:id',
  asyncHandler(async (req, res) => {
    const devRes = await query(
      `SELECT dp.*,
              u.timezone,
              COALESCE(
                (SELECT json_agg(s.name) FROM developer_skills ds JOIN skills s ON s.id = ds.skill_id WHERE ds.developer_id = dp.user_id),
                '[]'::json
              ) AS skills,
              (SELECT COUNT(*)::int FROM contracts c WHERE c.developer_id = dp.user_id AND c.status = 'completed') AS completed_projects
       FROM developer_profiles dp
       JOIN users u ON u.id = dp.user_id
       WHERE dp.user_id = $1 AND u.status = 'active'`,
      [req.params.id]
    );
    if (devRes.rows.length === 0) {
      return res.status(404).json({ error: 'Developer not found' });
    }
    const reviewsRes = await query(
      `SELECT r.*, j.title AS job_title, COALESCE(cp.full_name, u.email) AS client_name, cp.company_name AS client_company
       FROM ratings r
       JOIN jobs j ON j.id = r.job_id
       JOIN users u ON u.id = r.rater_id
       LEFT JOIN client_profiles cp ON cp.user_id = r.rater_id
       WHERE r.ratee_id = $1 AND r.moderated_hidden = FALSE
       ORDER BY r.created_at DESC`,
      [req.params.id]
    );
    res.json({ developer: devRes.rows[0], reviews: reviewsRes.rows });
  })
);

router.get(
  '/notifications',
  authenticate,
  asyncHandler(async (req, res) => {
    const items = await query(
      `SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 40`,
      [req.user.id]
    );
    res.json({ notifications: items.rows });
  })
);

router.post(
  '/notifications/read-all',
  authenticate,
  asyncHandler(async (req, res) => {
    await query(`UPDATE notifications SET is_read = TRUE WHERE user_id = $1`, [req.user.id]);
    res.json({ ok: true });
  })
);

export default router;
