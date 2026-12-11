import http from 'http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { runMigrations } from './db/migrate.js';
import { seedIfEmpty } from './db/seed.js';
import { initWebSocketServer } from './ws/hub.js';
import { query } from './db/index.js';
import { notifyUser, recordJobEvent } from './services/notifications.js';
import { transferToDeveloper } from './services/stripeService.js';

/**
 * Checks for awaiting_approval jobs whose auto_release_at window has elapsed.
 */
async function processAutoReleases() {
  try {
    const overdue = await query(
      `SELECT j.id, j.title, j.client_id, j.hired_developer_id, c.id AS contract_id, c.agreed_amount_cents, c.currency, c.platform_fee_bps
       FROM jobs j
       JOIN contracts c ON c.job_id = j.id
       WHERE j.status = 'awaiting_approval' AND j.auto_release_at IS NOT NULL AND j.auto_release_at <= NOW()`
    );

    for (const row of overdue.rows) {
      const feeCents = Math.round((row.agreed_amount_cents * row.platform_fee_bps) / 10000);
      const netCents = row.agreed_amount_cents - feeCents;
      const devProf = await query(
        `SELECT stripe_account_id FROM developer_profiles WHERE user_id = $1`,
        [row.hired_developer_id]
      );
      const transfer = await transferToDeveloper({
        amountCents: netCents,
        currency: row.currency,
        destinationAccountId: devProf.rows[0]?.stripe_account_id,
        metadata: { jobId: row.id, autoRelease: true },
      });

      await query(`UPDATE jobs SET status = 'completed', auto_release_at = NULL, updated_at = NOW() WHERE id = $1`, [
        row.id,
      ]);
      await query(`UPDATE contracts SET status = 'completed', completed_at = NOW() WHERE id = $1`, [
        row.contract_id,
      ]);
      await query(
        `INSERT INTO payouts (developer_id, contract_id, job_id, amount_cents, currency, stripe_transfer_id, status, statement_number)
         VALUES ($1, $2, $3, $4, $5, $6, 'paid', $7)`,
        [
          row.hired_developer_id,
          row.contract_id,
          row.id,
          netCents,
          row.currency,
          transfer.transferId,
          `STM-AUTO-${Date.now().toString().slice(-6)}`,
        ]
      );

      await notifyUser({
        userId: row.hired_developer_id,
        type: 'auto_released',
        title: 'Escrow auto-released',
        body: `Funds for "${row.title}" were automatically released after the review window.`,
        link: '/developer/payments',
      });
      await recordJobEvent({
        jobId: row.id,
        eventType: 'auto_released',
        summary: 'Escrow funds auto-released to developer after review window',
      });
    }
  } catch (err) {
    console.error('[auto-release] error:', err.message);
  }
}

async function start() {
  await runMigrations();
  await seedIfEmpty();

  const app = createApp();
  const server = http.createServer(app);
  initWebSocketServer(server);

  setInterval(processAutoReleases, 5 * 60 * 1000);

  server.listen(env.port, () => {
    console.log(`Websmith API & WebSocket server listening on http://localhost:${env.port}`);
  });
}

start().catch((err) => {
  console.error('Failed to start Websmith server:', err);
  process.exit(1);
});
