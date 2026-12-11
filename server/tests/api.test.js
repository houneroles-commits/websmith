import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app.js';
import { runMigrations } from '../src/db/migrate.js';
import { query, closeDb } from '../src/db/index.js';
import { canTransitionJob, assertJobTransition } from '../src/utils/stateMachine.js';

let app;
let clientToken;
let devToken;
let adminToken;
let devId;
let jobId;
let appId;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  await runMigrations();
  app = createApp();

  // Seed an admin directly
  const hash = await bcrypt.hash('AdminPass123!', 10);
  await query(
    `INSERT INTO users (email, password_hash, role, email_verified)
     VALUES ('test-admin@websmith.dev', $1, 'admin', TRUE)`,
    [hash]
  );
  await query(
    `INSERT INTO coupons (code, discount_type, discount_value, active)
     VALUES ('FORGE15', 'percent', 15, TRUE)`
  );
}, 30000);

afterAll(async () => {
  await closeDb();
});

describe('Job Lifecycle State Machine', () => {
  it('allows valid transitions and blocks invalid ones', () => {
    expect(canTransitionJob('draft', 'open')).toBe(true);
    expect(canTransitionJob('open', 'in_progress')).toBe(true);
    expect(canTransitionJob('in_progress', 'awaiting_approval')).toBe(true);
    expect(canTransitionJob('awaiting_approval', 'completed')).toBe(true);
    expect(canTransitionJob('completed', 'open')).toBe(false);
    expect(() => assertJobTransition('completed', 'in_progress')).toThrow();
  });
});

describe('Websmith End-to-End Marketplace Flow', () => {
  it('registers client and developer, blocks admin self-registration', async () => {
    const adminAttempt = await request(app).post('/api/auth/register').send({
      email: 'hacker@websmith.dev',
      password: 'Password123!',
      role: 'admin',
      fullName: 'Bad Actor',
    });
    expect(adminAttempt.status).toBe(400);

    const clientRes = await request(app).post('/api/auth/register').send({
      email: 'alice@studio.com',
      password: 'Password123!',
      role: 'client',
      fullName: 'Alice Studio',
      country: 'US',
      timezone: 'America/New_York',
      preferredCurrency: 'USD',
    });
    expect(clientRes.status).toBe(201);
    clientToken = clientRes.body.token;

    const devRes = await request(app).post('/api/auth/register').send({
      email: 'bob@smith.dev',
      password: 'Password123!',
      role: 'developer',
      fullName: 'Bob Smith',
      country: 'DE',
      timezone: 'Europe/Berlin',
      preferredCurrency: 'EUR',
    });
    expect(devRes.status).toBe(201);
    devToken = devRes.body.token;
    devId = devRes.body.user.id;

    const admRes = await request(app).post('/api/auth/login').send({
      email: 'test-admin@websmith.dev',
      password: 'AdminPass123!',
    });
    expect(admRes.status).toBe(200);
    adminToken = admRes.body.token;
  });

  it('prevents unapproved developer from applying until admin approves', async () => {
    const jobRes = await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        title: 'Custom SaaS Marketing Website',
        description: 'Need a fast React + Tailwind marketing site with blog and pricing.',
        projectType: 'landing_page',
        budgetType: 'fixed',
        budgetMinCents: 200000,
        budgetMaxCents: 200000,
        currency: 'USD',
        deadline: new Date(Date.now() + 14 * 86400000).toISOString(),
        skills: ['React', 'Tailwind CSS'],
      });
    expect(jobRes.status).toBe(201);
    jobId = jobRes.body.job.id;

    const blockedApply = await request(app)
      .post(`/api/jobs/${jobId}/apply`)
      .set('Authorization', `Bearer ${devToken}`)
      .send({
        coverMessage: 'I would love to build this marketing site for your team.',
        proposedPriceCents: 200000,
        estimatedDays: 10,
      });
    expect(blockedApply.status).toBe(403);
    expect(blockedApply.body.code).toBe('DEVELOPER_NOT_APPROVED');

    const approveRes = await request(app)
      .post(`/api/admin/users/${devId}/developer-approval`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'approved' });
    expect(approveRes.status).toBe(200);

    const applyRes = await request(app)
      .post(`/api/jobs/${jobId}/apply`)
      .set('Authorization', `Bearer ${devToken}`)
      .send({
        coverMessage: 'I would love to build this marketing site for your team.',
        proposedPriceCents: 200000,
        estimatedDays: 10,
      });
    expect(applyRes.status).toBe(201);
    appId = applyRes.body.application.id;
  });

  it('hires developer, funds escrow with coupon, handles revision, approves & rates', async () => {
    const hireRes = await request(app)
      .patch(`/api/jobs/${jobId}/applications/${appId}`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ action: 'accept' });
    expect(hireRes.status).toBe(200);
    expect(hireRes.body.contract.status).toBe('pending_funding');

    const fundRes = await request(app)
      .post('/api/payments/fund-escrow')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ jobId, couponCode: 'FORGE15' });
    expect(fundRes.status).toBe(201);
    expect(fundRes.body.payment.discount_cents).toBe(30000);
    expect(fundRes.body.payment.total_cents).toBe(170000);

    const deliver1 = await request(app)
      .post(`/api/jobs/${jobId}/deliver`)
      .set('Authorization', `Bearer ${devToken}`)
      .send({
        previewUrl: 'https://staging.example.com',
        repoUrl: 'https://github.com/example/repo',
        notes: 'Initial staging build ready for review.',
      });
    expect(deliver1.status).toBe(201);

    const revRes = await request(app)
      .post(`/api/jobs/${jobId}/request-revision`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ notes: 'Please adjust the hero font size on mobile breakpoints.' });
    expect(revRes.status).toBe(201);
    expect(revRes.body.revision.round_number).toBe(1);

    const deliver2 = await request(app)
      .post(`/api/jobs/${jobId}/deliver`)
      .set('Authorization', `Bearer ${devToken}`)
      .send({
        previewUrl: 'https://staging.example.com',
        repoUrl: 'https://github.com/example/repo',
        notes: 'Updated mobile hero typography as requested.',
      });
    expect(deliver2.status).toBe(201);

    const approveRes = await request(app)
      .post(`/api/jobs/${jobId}/approve`)
      .set('Authorization', `Bearer ${clientToken}`);
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.status).toBe('completed');
    expect(approveRes.body.payout.amount_cents).toBe(180000); // 200000 - 10% fee

    const rateRes = await request(app)
      .post(`/api/jobs/${jobId}/rate`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ score: 5, reviewText: 'Outstanding craftsmanship and fast turnaround!' });
    expect(rateRes.status).toBe(201);
  });
});
