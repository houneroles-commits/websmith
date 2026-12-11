import { query } from '../db/index.js';
import { broadcastToUser, broadcastGlobal } from '../ws/hub.js';

/**
 * Creates an in-app notification, pushes it over WebSocket, and logs/dispatches email.
 */
export async function notifyUser({ userId, type, title, body, link = '', sendEmail = true }) {
  const res = await query(
    `INSERT INTO notifications (user_id, type, title, body, link)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [userId, type, title, body, link]
  );
  const notification = res.rows[0];

  broadcastToUser(userId, {
    event: 'notification',
    data: notification,
  });

  if (sendEmail && process.env.NODE_ENV !== 'test') {
    console.log(`[email-dispatch] To user=${userId} | ${title}: ${body}`);
  }

  return notification;
}

/**
 * Posts an automatic system status message into the job's chatroom(s).
 */
export async function postSystemMessage({ jobId, body }) {
  const convos = await query(`SELECT id, client_id, developer_id FROM conversations WHERE job_id = $1`, [
    jobId,
  ]);
  for (const c of convos.rows) {
    const msgRes = await query(
      `INSERT INTO messages (conversation_id, sender_id, body, is_system, read_by)
       VALUES ($1, $2, $3, TRUE, '[]'::jsonb)
       RETURNING *`,
      [c.id, c.client_id, body]
    );
    const msg = { ...msgRes.rows[0], sender_name: 'Websmith System', sender_role: 'system' };
    broadcastToUser(c.client_id, { event: 'chat_message', data: msg });
    broadcastToUser(c.developer_id, { event: 'chat_message', data: msg });
  }
}

/**
 * Records a job lifecycle event for the activity timeline & real-time feed.
 */
export async function recordJobEvent({ jobId, actorId = null, eventType, summary, metadata = {} }) {
  const res = await query(
    `INSERT INTO job_events (job_id, actor_id, event_type, summary, metadata)
     VALUES ($1, $2, $3, $4, $5::jsonb)
     RETURNING *`,
    [jobId, actorId, eventType, summary, JSON.stringify(metadata)]
  );
  const event = res.rows[0];

  broadcastGlobal({
    event: 'job_updated',
    data: {
      jobId,
      eventType,
      summary,
      metadata,
      createdAt: event.created_at,
    },
  });

  return event;
}

/**
 * Writes an immutable audit log entry for admin and security-sensitive actions.
 */
export async function recordAuditLog({ actorId, action, targetType, targetId, details = {}, ipAddress = '' }) {
  await query(
    `INSERT INTO audit_logs (actor_id, action, target_type, target_id, details, ip_address)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
    [actorId, action, targetType, String(targetId), JSON.stringify(details), ipAddress]
  );
}
