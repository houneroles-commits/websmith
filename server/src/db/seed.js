import bcrypt from 'bcryptjs';
import path from 'path';
import { fileURLToPath } from 'url';
import { query, closeDb } from './index.js';
import { runMigrations } from './migrate.js';

export async function seedIfEmpty() {
  const existing = await query(`SELECT COUNT(*)::int AS count FROM users`);
  if (existing.rows[0].count > 0) {
    return false;
  }
  await runSeed();
  return true;
}

export async function runSeed() {
  console.log('[seed] Seeding Websmith demo data...');
  const passwordHash = await bcrypt.hash('Password123!', 10);

  // 1. Users
  const clientRes = await query(
    `INSERT INTO users (email, password_hash, role, email_verified, preferred_currency, timezone)
     VALUES ('client@websmith.dev', $1, 'client', TRUE, 'USD', 'America/New_York')
     RETURNING id`,
    [passwordHash]
  );
  const clientId = clientRes.rows[0].id;

  const dev1Res = await query(
    `INSERT INTO users (email, password_hash, role, email_verified, preferred_currency, timezone)
     VALUES ('dev@websmith.dev', $1, 'developer', TRUE, 'EUR', 'Europe/Stockholm')
     RETURNING id`,
    [passwordHash]
  );
  const dev1Id = dev1Res.rows[0].id;

  const dev2Res = await query(
    `INSERT INTO users (email, password_hash, role, email_verified, preferred_currency, timezone)
     VALUES ('dev2@websmith.dev', $1, 'developer', TRUE, 'USD', 'Asia/Tokyo')
     RETURNING id`,
    [passwordHash]
  );
  const dev2Id = dev2Res.rows[0].id;

  const pendingDevRes = await query(
    `INSERT INTO users (email, password_hash, role, email_verified, preferred_currency, timezone)
     VALUES ('pending@websmith.dev', $1, 'developer', TRUE, 'EUR', 'Europe/Dublin')
     RETURNING id`,
    [passwordHash]
  );
  const pendingDevId = pendingDevRes.rows[0].id;

  const adminRes = await query(
    `INSERT INTO users (email, password_hash, role, email_verified, preferred_currency, timezone)
     VALUES ('admin@websmith.dev', $1, 'admin', TRUE, 'USD', 'Europe/London')
     RETURNING id`,
    [passwordHash]
  );
  const adminId = adminRes.rows[0].id;

  // 2. Profiles
  await query(
    `INSERT INTO client_profiles (user_id, full_name, company_name, country, bio, default_payment_method_last4, default_payment_method_brand)
     VALUES ($1, 'Elena Vance', 'Vance Architecture Studio', 'US', 'Boutique architecture & design practice commissioning bespoke digital flagships.', '4242', 'Visa')`,
    [clientId]
  );

  await query(
    `INSERT INTO developer_profiles (
       user_id, full_name, headline, bio, country, hourly_rate_cents, availability,
       approval_status, approved_by, approved_at, portfolio_links, portfolio_items,
       certifications, languages, stripe_account_id, stripe_onboarding_complete,
       reputation_score, avg_rating, total_reviews, completion_rate, avg_response_minutes, trust_badges
     ) VALUES (
       $1, 'Marcus Lindqvist', 'Principal Full-Stack & Design Engineer',
       '10+ years crafting high-converting web apps, headless e-commerce storefronts, and custom design systems for international brands.',
       'SE', 11500, 'available', 'approved', $2, NOW(),
       '["https://lindqvist.studio", "https://github.com/mlindqvist"]'::jsonb,
       '[{"title":"Nordic Roasters Storefront","url":"https://example.com/nordic","description":"Headless Shopify + Next.js with sub-second page loads"},{"title":"Krono SaaS Platform","url":"https://example.com/krono","description":"Multi-tenant analytics dashboard in React & Postgres"}]'::jsonb,
       '["AWS Certified Solutions Architect", "Stripe Verified Partner"]'::jsonb,
       '["English", "Swedish", "German"]'::jsonb,
       'acct_sim_marcus01', TRUE, 96.40, 4.92, 12, 100.00, 25,
       '["Vetted Smith", "Top Rated", "Fast Responder", "Master Builder", "Payout Verified"]'::jsonb
     )`,
    [dev1Id, adminId]
  );

  await query(
    `INSERT INTO developer_profiles (
       user_id, full_name, headline, bio, country, hourly_rate_cents, availability,
       approval_status, approved_by, approved_at, portfolio_links, portfolio_items,
       certifications, languages, stripe_account_id, stripe_onboarding_complete,
       reputation_score, avg_rating, total_reviews, completion_rate, avg_response_minutes, trust_badges
     ) VALUES (
       $1, 'Sora Takahashi', 'Interactive Frontend & Webflow Specialist',
       'Specializing in editorial landing pages, WebGL motion, and technical SEO audits for global startups.',
       'JP', 9500, 'available', 'approved', $2, NOW(),
       '["https://sora.build"]'::jsonb,
       '[{"title":"Aether Audio Launch","url":"https://example.com/aether","description":"Product launch site with 60fps scroll choreography"}]'::jsonb,
       '["Google Technical SEO Specialist"]'::jsonb,
       '["English", "Japanese"]'::jsonb,
       'acct_sim_sora0002', TRUE, 91.80, 4.85, 7, 100.00, 35,
       '["Vetted Smith", "Top Rated", "Fast Responder", "Payout Verified"]'::jsonb
     )`,
    [dev2Id, adminId]
  );

  await query(
    `INSERT INTO developer_profiles (
       user_id, full_name, headline, bio, country, hourly_rate_cents, availability,
       approval_status, portfolio_links, languages
     ) VALUES (
       $1, 'Liam O''Connor', 'WordPress & WooCommerce Developer',
       'Building fast, accessible CMS sites and custom WooCommerce plugins.',
       'IE', 7500, 'available', 'pending',
       '["https://liamoconnor.dev"]'::jsonb,
       '["English"]'::jsonb
     )`,
    [pendingDevId]
  );

  // 3. Categories
  const catData = [
    ['Landing Pages', 'landing-pages', 'Layout', 'High-converting product & campaign landing pages', 1],
    ['E-Commerce', 'ecommerce', 'ShoppingBag', 'Custom Shopify, WooCommerce, and headless storefronts', 2],
    ['Web Apps', 'web-apps', 'Cpu', 'Full-stack React, Next.js, and SaaS applications', 3],
    ['WordPress / CMS', 'wordpress-cms', 'FileText', 'Editorial sites, headless CMS, and custom themes', 4],
    ['Portfolios', 'portfolios', 'Sparkles', 'Bespoke brand & creative studio showcases', 5],
    ['Redesigns', 'redesigns', 'RefreshCw', 'Modern UX/UI overhauls and performance upgrades', 6],
    ['SEO Setup', 'seo-setup', 'Search', 'Technical SEO, Core Web Vitals, and schema markup', 7],
  ];
  const categories = {};
  for (const [name, slug, icon, desc, sortOrder] of catData) {
    const r = await query(
      `INSERT INTO categories (name, slug, icon, description, sort_order) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
      [name, slug, icon, desc, sortOrder]
    );
    categories[slug] = r.rows[0].id;
  }

  // 4. Skills
  const skillNames = [
    'React',
    'Next.js',
    'TypeScript',
    'Tailwind CSS',
    'Node.js',
    'PostgreSQL',
    'Shopify',
    'Webflow',
    'WordPress',
    'Stripe',
    'Technical SEO',
    'Framer Motion',
  ];
  const skills = {};
  for (const name of skillNames) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const r = await query(`INSERT INTO skills (name, slug) VALUES ($1, $2) RETURNING id`, [name, slug]);
    skills[name] = r.rows[0].id;
  }

  for (const s of ['React', 'Next.js', 'TypeScript', 'Node.js', 'PostgreSQL', 'Stripe']) {
    await query(`INSERT INTO developer_skills (developer_id, skill_id) VALUES ($1, $2)`, [dev1Id, skills[s]]);
  }
  for (const s of ['React', 'Tailwind CSS', 'Webflow', 'Framer Motion', 'Technical SEO']) {
    await query(`INSERT INTO developer_skills (developer_id, skill_id) VALUES ($1, $2)`, [dev2Id, skills[s]]);
  }

  // 5. Coupons
  await query(
    `INSERT INTO coupons (code, description, discount_type, discount_value, currency, max_uses, min_order_cents, active, created_by)
     VALUES
     ('FORGE15', '15% off your first Websmith project escrow', 'percent', 15, 'USD', 100, 20000, TRUE, $1),
     ('WELCOME100', '$100 off projects over $1,000', 'fixed', 10000, 'USD', 50, 100000, TRUE, $1)`,
    [adminId]
  );

  // 6. Jobs across lifecycle stages
  const futureDate = (days) => new Date(Date.now() + days * 86400000).toISOString();
  const pastDate = (days) => new Date(Date.now() - days * 86400000).toISOString();

  // Job 1: Open
  const job1 = (
    await query(
      `INSERT INTO jobs (client_id, category_id, title, description, project_type, budget_type, budget_min_cents, budget_max_cents, currency, deadline, reference_links, status, revision_limit)
       VALUES ($1, $2, 'Architectural Studio Portfolio & Case Study CMS',
       'We need a refined, editorial portfolio website for our 14-person architecture practice. Must support high-resolution project galleries, a headless CMS for case studies, smooth page transitions, and 95+ Lighthouse performance.',
       'portfolio', 'range', 350000, 550000, 'USD', $3, '["https://vance-arch.example.com"]'::jsonb, 'open', 3)
       RETURNING id`,
      [clientId, categories['portfolios'], futureDate(28)]
    )
  ).rows[0].id;
  for (const s of ['Next.js', 'TypeScript', 'Tailwind CSS', 'Framer Motion']) {
    await query(`INSERT INTO job_skills (job_id, skill_id) VALUES ($1, $2)`, [job1, skills[s]]);
  }
  await query(
    `INSERT INTO job_milestones (job_id, title, description, amount_cents, sort_order)
     VALUES ($1, 'Design System & Interactive Prototype', 'Typography, layout grid, and key templates', 180000, 1),
            ($1, 'CMS Integration & Production Launch', 'Full Sanity/headless CMS + Lighthouse optimization', 240000, 2)`,
    [job1]
  );
  await query(
    `INSERT INTO applications (job_id, developer_id, cover_message, proposed_price_cents, currency, estimated_days, status)
     VALUES ($1, $2, 'Your studio aesthetic aligns closely with my recent Nordic editorial builds. I can deliver a sub-second Next.js + Sanity architecture in 3 weeks.', 420000, 'USD', 21, 'pending')`,
    [job1, dev1Id]
  );
  await query(
    `INSERT INTO job_events (job_id, actor_id, event_type, summary)
     VALUES ($1, $2, 'job_published', 'Project "Architectural Studio Portfolio & Case Study CMS" published to marketplace')`,
    [job1, clientId]
  );

  // Job 2: Open
  const job2 = (
    await query(
      `INSERT INTO jobs (client_id, category_id, title, description, project_type, budget_type, budget_min_cents, budget_max_cents, currency, deadline, status)
       VALUES ($1, $2, 'Headless Shopify Plus Storefront for Artisanal Ceramics',
       'Looking for an experienced e-commerce engineer to build a fast, internationalized Shopify storefront supporting EUR, GBP, and USD with custom product configurator.',
       'ecommerce', 'fixed', 600000, 600000, 'EUR', $3, 'open')
       RETURNING id`,
      [clientId, categories['ecommerce'], futureDate(35)]
    )
  ).rows[0].id;
  for (const s of ['React', 'Shopify', 'Stripe', 'TypeScript']) {
    await query(`INSERT INTO job_skills (job_id, skill_id) VALUES ($1, $2)`, [job2, skills[s]]);
  }
  await query(
    `INSERT INTO job_events (job_id, actor_id, event_type, summary)
     VALUES ($1, $2, 'job_published', 'Project "Headless Shopify Plus Storefront for Artisanal Ceramics" published')`,
    [job2, clientId]
  );

  // Job 3: In Progress (Funded Escrow + Active Chat)
  const job3 = (
    await query(
      `INSERT INTO jobs (client_id, category_id, title, description, project_type, budget_type, budget_min_cents, budget_max_cents, currency, deadline, status, hired_developer_id)
       VALUES ($1, $2, 'B2B Client Portal & Invoice Dashboard',
       'Build a secure client portal with role-based access, Stripe billing history, and real-time project status tracking.',
       'web_app', 'fixed', 480000, 480000, 'USD', $3, 'in_progress', $4)
       RETURNING id`,
      [clientId, categories['web-apps'], futureDate(18), dev1Id]
    )
  ).rows[0].id;
  const app3 = (
    await query(
      `INSERT INTO applications (job_id, developer_id, cover_message, proposed_price_cents, currency, estimated_days, status)
       VALUES ($1, $2, 'I have built multiple Stripe-integrated B2B portals with PostgreSQL and React.', 480000, 'USD', 20, 'accepted')
       RETURNING id`,
      [job3, dev1Id]
    )
  ).rows[0].id;
  const contract3 = (
    await query(
      `INSERT INTO contracts (job_id, client_id, developer_id, application_id, agreed_amount_cents, currency, platform_fee_bps, status, started_at)
       VALUES ($1, $2, $3, $4, 480000, 'USD', 1000, 'active', $5)
       RETURNING id`,
      [job3, clientId, dev1Id, app3, pastDate(5)]
    )
  ).rows[0].id;
  await query(
    `INSERT INTO payments (user_id, contract_id, job_id, amount_cents, discount_cents, tax_cents, fee_cents, total_cents, currency, stripe_payment_intent_id, receipt_number, status, created_at)
     VALUES ($1, $2, $3, 480000, 0, 0, 48000, 480000, 'USD', 'pi_sim_seed_003', 'RCP-100301', 'succeeded', $4)`,
    [clientId, contract3, job3, pastDate(5)]
  );
  await query(
    `INSERT INTO escrow_transactions (contract_id, job_id, type, amount_cents, currency, status, stripe_payment_intent_id, notes)
     VALUES ($1, $2, 'fund', 480000, 'USD', 'completed', 'pi_sim_seed_003', 'Initial escrow funding')`,
    [contract3, job3]
  );
  const conv3 = (
    await query(
      `INSERT INTO conversations (job_id, client_id, developer_id) VALUES ($1, $2, $3) RETURNING id`,
      [job3, clientId, dev1Id]
    )
  ).rows[0].id;
  await query(
    `INSERT INTO messages (conversation_id, sender_id, body, read_by)
     VALUES ($1, $2, 'Hi Marcus! Escrow is funded. Looking forward to seeing the first staging build.', $4::jsonb),
            ($1, $3, 'Thanks Elena! Database schema and auth scaffolding are complete. Staging preview will be ready Thursday.', $4::jsonb)`,
    [conv3, clientId, dev1Id, JSON.stringify([clientId, dev1Id])]
  );
  await query(
    `INSERT INTO job_events (job_id, actor_id, event_type, summary)
     VALUES ($1, $2, 'escrow_funded', 'Escrow funded ($4,800.00) — project moved to In Progress')`,
    [job3, clientId]
  );

  // Job 4: Awaiting Approval (Client can test Approve / Request Revision!)
  const job4 = (
    await query(
      `INSERT INTO jobs (client_id, category_id, title, description, project_type, budget_type, budget_min_cents, budget_max_cents, currency, deadline, status, hired_developer_id, auto_release_at)
       VALUES ($1, $2, 'Product Launch Landing Page & Technical SEO',
       'High-impact launch page for our new studio monograph with newsletter capture and schema.org structured data.',
       'landing_page', 'fixed', 220000, 220000, 'USD', $3, 'awaiting_approval', $4, $5)
       RETURNING id`,
      [clientId, categories['landing-pages'], futureDate(5), dev2Id, futureDate(6)]
    )
  ).rows[0].id;
  const app4 = (
    await query(
      `INSERT INTO applications (job_id, developer_id, cover_message, proposed_price_cents, currency, estimated_days, status)
       VALUES ($1, $2, 'Excited to craft this editorial launch page with full Core Web Vitals optimization.', 220000, 'USD', 10, 'accepted')
       RETURNING id`,
      [job4, dev2Id]
    )
  ).rows[0].id;
  const contract4 = (
    await query(
      `INSERT INTO contracts (job_id, client_id, developer_id, application_id, agreed_amount_cents, currency, platform_fee_bps, status, started_at)
       VALUES ($1, $2, $3, $4, 220000, 'USD', 1000, 'active', $5)
       RETURNING id`,
      [job4, clientId, dev2Id, app4, pastDate(8)]
    )
  ).rows[0].id;
  await query(
    `INSERT INTO payments (user_id, contract_id, job_id, amount_cents, discount_cents, tax_cents, fee_cents, total_cents, currency, stripe_payment_intent_id, receipt_number, status, created_at)
     VALUES ($1, $2, $3, 220000, 0, 0, 22000, 220000, 'USD', 'pi_sim_seed_004', 'RCP-100401', 'succeeded', $4)`,
    [clientId, contract4, job4, pastDate(8)]
  );
  await query(
    `INSERT INTO deliverables (job_id, developer_id, preview_url, repo_url, notes)
     VALUES ($1, $2, 'https://monograph-staging.websmith.dev', 'https://github.com/websmith-demo/monograph-launch', 'All sections implemented, Lighthouse Performance 99, SEO 100, responsive across mobile/tablet/desktop.')`,
    [job4, dev2Id]
  );
  await query(
    `INSERT INTO conversations (job_id, client_id, developer_id) VALUES ($1, $2, $3)`,
    [job4, clientId, dev2Id]
  );
  await query(
    `INSERT INTO job_events (job_id, actor_id, event_type, summary)
     VALUES ($1, $2, 'delivery_submitted', 'Deliverables submitted — awaiting client approval')`,
    [job4, dev2Id]
  );

  // Job 5: Completed (with Payout & Rating)
  const job5 = (
    await query(
      `INSERT INTO jobs (client_id, category_id, title, description, project_type, budget_type, budget_min_cents, budget_max_cents, currency, deadline, status, hired_developer_id)
       VALUES ($1, $2, 'Corporate Website Redesign & Accessibility Audit',
       'Full visual refresh and WCAG AA compliance overhaul of our existing marketing site.',
       'redesign', 'fixed', 320000, 320000, 'USD', $3, 'completed', $4)
       RETURNING id`,
      [clientId, categories['redesigns'], pastDate(10), dev1Id]
    )
  ).rows[0].id;
  const app5 = (
    await query(
      `INSERT INTO applications (job_id, developer_id, cover_message, proposed_price_cents, currency, estimated_days, status)
       VALUES ($1, $2, 'Happy to lead your WCAG AA redesign and performance upgrade.', 320000, 'USD', 14, 'accepted')
       RETURNING id`,
      [job5, dev1Id]
    )
  ).rows[0].id;
  const contract5 = (
    await query(
      `INSERT INTO contracts (job_id, client_id, developer_id, application_id, agreed_amount_cents, currency, platform_fee_bps, status, started_at, completed_at)
       VALUES ($1, $2, $3, $4, 320000, 'USD', 1000, 'completed', $5, $6)
       RETURNING id`,
      [job5, clientId, dev1Id, app5, pastDate(24), pastDate(10)]
    )
  ).rows[0].id;
  await query(
    `INSERT INTO payments (user_id, contract_id, job_id, amount_cents, discount_cents, tax_cents, fee_cents, total_cents, currency, stripe_payment_intent_id, receipt_number, status, created_at)
     VALUES ($1, $2, $3, 320000, 0, 0, 32000, 320000, 'USD', 'pi_sim_seed_005', 'RCP-100501', 'succeeded', $4)`,
    [clientId, contract5, job5, pastDate(24)]
  );
  await query(
    `INSERT INTO payouts (developer_id, contract_id, job_id, amount_cents, currency, stripe_transfer_id, status, statement_number, created_at)
     VALUES ($1, $2, $3, 288000, 'USD', 'tr_sim_seed_005', 'paid', 'STM-100501', $4)`,
    [dev1Id, contract5, job5, pastDate(10)]
  );
  await query(
    `INSERT INTO ratings (job_id, rater_id, ratee_id, score, review_text)
     VALUES ($1, $2, $3, 5, 'Marcus delivered ahead of schedule with impeccable attention to typography and accessibility.')`,
    [job5, clientId, dev1Id]
  );
  await query(
    `INSERT INTO job_events (job_id, actor_id, event_type, summary)
     VALUES ($1, $2, 'approved_and_paid', 'Work approved and escrow released ($2,880.00 net)')`,
    [job5, clientId]
  );

  // Job 6: Disputed (For Admin Dispute Resolution screen)
  const job6 = (
    await query(
      `INSERT INTO jobs (client_id, category_id, title, description, project_type, budget_type, budget_min_cents, budget_max_cents, currency, deadline, status, hired_developer_id)
       VALUES ($1, $2, 'Custom WordPress Booking Plugin Integration',
       'Integrate third-party calendar sync and multi-timezone booking form into existing WordPress theme.',
       'cms_site', 'fixed', 150000, 150000, 'USD', $3, 'disputed', $4)
       RETURNING id`,
      [clientId, categories['wordpress-cms'], pastDate(2), dev2Id]
    )
  ).rows[0].id;
  const contract6 = (
    await query(
      `INSERT INTO contracts (job_id, client_id, developer_id, agreed_amount_cents, currency, platform_fee_bps, status, started_at)
       VALUES ($1, $2, $3, 150000, 'USD', 1000, 'disputed', $4)
       RETURNING id`,
      [job6, clientId, dev2Id, pastDate(12)]
    )
  ).rows[0].id;
  await query(
    `INSERT INTO payments (user_id, contract_id, job_id, amount_cents, discount_cents, tax_cents, fee_cents, total_cents, currency, stripe_payment_intent_id, receipt_number, status, created_at)
     VALUES ($1, $2, $3, 150000, 0, 0, 15000, 150000, 'USD', 'pi_sim_seed_006', 'RCP-100601', 'succeeded', $4)`,
    [clientId, contract6, job6, pastDate(12)]
  );
  await query(
    `INSERT INTO disputes (job_id, contract_id, raised_by, reason, status)
     VALUES ($1, $2, $3, 'Calendar sync fails for Tokyo/New York DST transitions; developer completed UI but backend webhook is incomplete.', 'open')`,
    [job6, contract6, clientId]
  );
  const conv6 = (
    await query(
      `INSERT INTO conversations (job_id, client_id, developer_id) VALUES ($1, $2, $3) RETURNING id`,
      [job6, clientId, dev2Id]
    )
  ).rows[0].id;
  await query(
    `INSERT INTO messages (conversation_id, sender_id, body, read_by)
     VALUES ($1, $2, 'The UI looks great, but timezone offsets are off by 1 hour for EST.', $4::jsonb),
            ($1, $3, 'I implemented the requested scope; the external calendar API rate-limited our test key.', $4::jsonb)`,
    [conv6, clientId, dev2Id, JSON.stringify([clientId, dev2Id])]
  );
  await query(
    `INSERT INTO job_events (job_id, actor_id, event_type, summary)
     VALUES ($1, $2, 'dispute_opened', 'Dispute raised — escrow frozen for admin review')`,
    [job6, clientId]
  );

  await query(
    `INSERT INTO audit_logs (actor_id, action, target_type, target_id, details)
     VALUES ($1, 'developer_approved', 'user', $2, '{"note":"Initial seed vetting"}'::jsonb)`,
    [adminId, dev1Id]
  );

  console.log('[seed] Demo data seeded successfully.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  runMigrations()
    .then(() => runSeed())
    .then(async () => {
      await closeDb();
    })
    .catch(async (err) => {
      console.error('[seed] Failed:', err);
      await closeDb();
      process.exit(1);
    });
}
