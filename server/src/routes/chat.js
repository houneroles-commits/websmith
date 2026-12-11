import express from 'express';
import { z } from 'zod';
import { query } from '../db/index.js';
import { authenticate } from '../middleware/auth.js';
import { validate, asyncHandler } from '../middleware/validate.js';
import { broadcastToUser, getOnlineUserIds } from '../ws/hub.js';
import { notifyUser } from '../services/notifications.js';

const router = express.Router();

/**
 * List conversations for the authenticated user
 */
router.get(
  '/conversations',
  authenticate,
  asyncHandler(async (req, res) => {
    const convos = await query(
      `SELECT c.*,
              j.title AS job_title,
              j.status AS job_status,
              j.budget_max_cents AS job_budget_cents,
              j.currency AS job_currency,
              j.deadline AS job_deadline,
              cp.full_name AS client_name,
              cp.avatar_url AS client_avatar,
              dp.full_name AS developer_name,
              dp.avatar_url AS developer_avatar,
              (SELECT body FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message,
              (SELECT created_at FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message_at,
              (SELECT COUNT(*)::int FROM messages m WHERE m.conversation_id = c.id AND m.sender_id <> $1 AND NOT (m.read_by ? $1::text)) AS unread_count
       FROM conversations c
       JOIN jobs j ON j.id = c.job_id
       LEFT JOIN client_profiles cp ON cp.user_id = c.client_id
       LEFT JOIN developer_profiles dp ON dp.user_id = c.developer_id
       WHERE c.client_id = $1 OR c.developer_id = $1
       ORDER BY c.updated_at DESC`,
      [req.user.id]
    );
    res.json({ conversations: convos.rows, onlineUsers: getOnlineUserIds() });
  })
);

/**
 * Get messages in a conversation (accessible to participants and admins)
 */
router.get(
  '/conversations/:id/messages',
  authenticate,
  asyncHandler(async (req, res) => {
    const convRes = await query(`SELECT * FROM conversations WHERE id = $1`, [req.params.id]);
    if (convRes.rows.length === 0) return res.status(404).json({ error: 'Conversation not found' });
    const conv = convRes.rows[0];

    if (
      req.user.role !== 'admin' &&
      conv.client_id !== req.user.id &&
      conv.developer_id !== req.user.id
    ) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const msgs = await query(
      `SELECT m.*,
              COALESCE(cp.full_name, dp.full_name, u.email) AS sender_name,
              u.role AS sender_role
       FROM messages m
       JOIN users u ON u.id = m.sender_id
       LEFT JOIN client_profiles cp ON cp.user_id = m.sender_id
       LEFT JOIN developer_profiles dp ON dp.user_id = m.sender_id
       WHERE m.conversation_id = $1
       ORDER BY m.created_at ASC`,
      [conv.id]
    );

    res.json({ conversation: conv, messages: msgs.rows });
  })
);

/**
 * Send message with optional attachments
 */
router.post(
  '/conversations/:id/messages',
  authenticate,
  validate(
    z.object({
      body: z.string().min(1).max(4000),
      attachments: z.array(z.any()).max(5).optional().default([]),
    })
  ),
  asyncHandler(async (req, res) => {
    const convRes = await query(`SELECT * FROM conversations WHERE id = $1`, [req.params.id]);
    if (convRes.rows.length === 0) return res.status(404).json({ error: 'Conversation not found' });
    const conv = convRes.rows[0];

    if (conv.client_id !== req.user.id && conv.developer_id !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const msgRes = await query(
      `INSERT INTO messages (conversation_id, sender_id, body, attachments, read_by)
       VALUES ($1, $2, $3, $4::jsonb, $5::jsonb)
       RETURNING *`,
      [
        conv.id,
        req.user.id,
        req.body.body,
        JSON.stringify(req.body.attachments),
        JSON.stringify([req.user.id]),
      ]
    );
    await query(`UPDATE conversations SET updated_at = NOW() WHERE id = $1`, [conv.id]);

    const message = msgRes.rows[0];
    const recipientId = req.user.id === conv.client_id ? conv.developer_id : conv.client_id;

    broadcastToUser(recipientId, {
      event: 'chat_message',
      data: message,
    });

    await notifyUser({
      userId: recipientId,
      type: 'message',
      title: 'New project message',
      body: req.body.body.slice(0, 120),
      link: `/messages/${conv.id}`,
      sendEmail: false,
    });

    res.status(201).json({ message });
  })
);

/**
 * Mark messages as read (read receipts)
 */
router.post(
  '/conversations/:id/read',
  authenticate,
  asyncHandler(async (req, res) => {
    const convRes = await query(`SELECT * FROM conversations WHERE id = $1`, [req.params.id]);
    if (convRes.rows.length === 0) return res.status(404).json({ error: 'Conversation not found' });
    const conv = convRes.rows[0];

    await query(
      `UPDATE messages
       SET read_by = read_by || to_jsonb($2::text)
       WHERE conversation_id = $1 AND NOT (read_by ? $2::text)`,
      [conv.id, req.user.id]
    );

    const otherId = req.user.id === conv.client_id ? conv.developer_id : conv.client_id;
    broadcastToUser(otherId, {
      event: 'read_receipt',
      data: { conversationId: conv.id, readerId: req.user.id },
    });

    res.json({ ok: true });
  })
);

/**
 * Flag a message for moderation
 */
router.post(
  '/messages/:msgId/flag',
  authenticate,
  validate(z.object({ reason: z.string().min(4).max(500) })),
  asyncHandler(async (req, res) => {
    await query(`UPDATE messages SET flagged = TRUE, flag_reason = $2 WHERE id = $1`, [
      req.params.msgId,
      req.body.reason,
    ]);
    res.json({ message: 'Message flagged for moderation' });
  })
);

export default router;
