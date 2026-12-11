import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  ShieldCheck,
  MessageSquare,
  CheckCircle2,
  Star,
  Lock,
  Layers,
  Scale,
  UserCheck,
  ChevronDown,
  FileText,
  CreditCard,
  Rocket,
  Users,
  Globe,
  Clock,
  Award,
  Sparkles,
} from 'lucide-react';
import { Button, Card, Badge, Input, Select } from '../components/UI.jsx';
import { Interactive3DBackground } from '../components/Interactive3DBackground.jsx';
import { useApp } from '../context/AppContext.jsx';
import { formatMoney } from '../lib/format.js';

function PageHero3D({ badge, title, subtitle, primaryCta, secondaryCta }) {
  return (
    <section className="relative overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-16 sm:px-12 sm:py-24 mb-12">
      <Interactive3DBackground density={36} />
      <div className="relative z-10 max-w-3xl space-y-5">
        <Badge tone="accent">
          <Sparkles className="w-3.5 h-3.5" />
          {badge}
        </Badge>
        <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.08]">
          {title}
        </h1>
        <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-2xl">
          {subtitle}
        </p>
        {(primaryCta || secondaryCta) && (
          <div className="flex flex-wrap gap-3 pt-2">
            {primaryCta && (
              <Link to={primaryCta.to}>
                <Button size="lg" variant="primary">
                  {primaryCta.label}
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            )}
            {secondaryCta && (
              <Link to={secondaryCta.to}>
                <Button size="lg" variant="outline">
                  {secondaryCta.label}
                </Button>
              </Link>
            )}
          </div>
        )}
        <p className="text-[11px] font-mono text-[var(--text-muted)] pt-2">
          Move your cursor or click anywhere in this banner to interact with the 3D mesh.
        </p>
      </div>
    </section>
  );
}

const STEPS = [
  {
    step: '01',
    title: 'Post a technical brief',
    icon: FileText,
    summary: 'Define your project type, required tech stack, milestones, deadline, and budget.',
    detail:
      'Whether you need a high-converting landing page, a headless Shopify storefront, or a full-stack SaaS web app, your brief goes live immediately to our public job board and vetted developer feeds.',
  },
  {
    step: '02',
    title: 'Receive vetted proposals',
    icon: Users,
    summary: 'Only admin-approved developers with verified portfolios can apply.',
    detail:
      'Review cover messages, proposed fixed or milestone pricing, estimated delivery timelines, and verified client ratings—without spam from unvetted accounts.',
  },
  {
    step: '03',
    title: 'Shortlist & chat in real time',
    icon: MessageSquare,
    summary: 'Open a live WebSocket project room before you hire.',
    detail:
      'Discuss architecture, timezone overlap, and deliverables directly with shortlisted engineers. All timestamps automatically adapt to each participant’s local timezone.',
  },
  {
    step: '04',
    title: 'Hire & fund Stripe escrow',
    icon: CreditCard,
    summary: 'Deposit funds safely into platform escrow before work starts.',
    detail:
      'Apply promo codes (such as FORGE15), review the transparent fee breakdown, and download an instant receipt. Funds are held securely by the platform—never released prematurely.',
  },
  {
    step: '05',
    title: 'Build & track milestones',
    icon: Layers,
    summary: 'Collaborate with file sharing, read receipts, and activity timelines.',
    detail:
      'Every milestone funding, delivery, and status change posts an automatic system message in your project chatroom and updates the immutable job timeline.',
  },
  {
    step: '06',
    title: 'Review staging & approve',
    icon: CheckCircle2,
    summary: 'Inspect preview links, repositories, and deliverables.',
    detail:
      'Approve the build to release payment, or request structured revisions up to the project’s revision limit. If a client becomes unresponsive after delivery, funds auto-release after the review window.',
  },
  {
    step: '07',
    title: 'Escrow payout & mutual ratings',
    icon: Rocket,
    summary: 'Platform deducts its 10% commission and pays the developer via Stripe Connect.',
    detail:
      'Both parties leave a 1–5 star review that feeds directly into the developer’s reputation score, completion rate, and trust badges.',
  },
];

export function HowItWorksPage() {
  const [activeStep, setActiveStep] = useState(0);

  return (
    <div className="space-y-14">
      <PageHero3D
        badge="Workflow & State Machine"
        title="One continuous, escrow-enforced workflow from brief to launch."
        subtitle="WebSmith eliminates guesswork by enforcing every project transition through a strict backend state machine—protecting both client budgets and developer time."
        primaryCta={{ label: 'Post a Project', to: '/signup?role=client' }}
        secondaryCta={{ label: 'Browse Open Jobs', to: '/browse' }}
      />

      {/* Interactive 7-Step Explorer */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-2">
          {STEPS.map((s, idx) => (
            <button
              key={s.step}
              onClick={() => setActiveStep(idx)}
              className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                activeStep === idx
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs font-bold text-[var(--accent-text)]">{s.step}</span>
                <span className="font-bold text-sm">{s.title}</span>
              </div>
              <s.icon className="w-4 h-4 text-[var(--accent-text)]" />
            </button>
          ))}
        </div>

        <Card className="lg:col-span-7 p-8 space-y-5">
          <div className="flex items-center justify-between">
            <Badge tone="accent">STEP {STEPS[activeStep].step} OF 07</Badge>
            <span className="text-xs font-mono text-[var(--text-muted)]">State-Machine Enforced</span>
          </div>
          <h2 className="font-display text-3xl font-bold">{STEPS[activeStep].title}</h2>
          <p className="text-base font-medium text-[var(--text-primary)]">{STEPS[activeStep].summary}</p>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{STEPS[activeStep].detail}</p>
          <div className="pt-4 border-t border-[var(--border-subtle)] flex justify-between">
            <Button
              variant="outline"
              size="sm"
              disabled={activeStep === 0}
              onClick={() => setActiveStep((i) => Math.max(0, i - 1))}
            >
              Previous Step
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={activeStep === STEPS.length - 1}
              onClick={() => setActiveStep((i) => Math.min(STEPS.length - 1, i + 1))}
            >
              Next Step
            </Button>
          </div>
        </Card>
      </section>

      {/* Lifecycle States */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold">Enforced Job Lifecycle States</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {['draft', 'open', 'in_review', 'in_progress', 'awaiting_approval', 'completed', 'disputed', 'cancelled'].map(
            (st, i) => (
              <Card key={st} padding="p-3.5" className="text-center">
                <div className="font-mono text-[10px] text-[var(--text-muted)]">0{i + 1}</div>
                <div className="font-mono text-xs font-bold mt-1 text-[var(--accent-text)]">{st}</div>
              </Card>
            )
          )}
        </div>
      </section>
    </div>
  );
}

export function ForClientsPage() {
  return (
    <div className="space-y-14">
      <PageHero3D
        badge="For Brands & Founders"
        title="Commission custom websites without agency bloat or payment risk."
        subtitle="Connect directly with vetted engineers worldwide, fund milestones via Stripe escrow, and review live staging builds before releasing a single dollar."
        primaryCta={{ label: 'Post a Project Free', to: '/signup?role=client' }}
        secondaryCta={{ label: 'Discover Vetted Smiths', to: '/developers' }}
      />

      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          {
            icon: UserCheck,
            title: 'Admin-Vetted Engineers',
            desc: 'Every developer passes manual portfolio and technical review before they can bid on your project.',
          },
          {
            icon: ShieldCheck,
            title: 'Zero-Risk Escrow',
            desc: 'Your budget stays locked in Stripe escrow. Release milestone payouts only when deliverables meet your spec.',
          },
          {
            icon: Globe,
            title: 'Multi-Currency & Timezones',
            desc: 'Post in USD, EUR, GBP, CAD, AUD, or JPY with automatic FX display and timezone-aware deadlines.',
          },
        ].map((item) => (
          <Card key={item.title} className="space-y-3">
            <item.icon className="w-6 h-6 text-[var(--accent-text)]" />
            <h3 className="font-display text-xl font-bold">{item.title}</h3>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{item.desc}</p>
          </Card>
        ))}
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="p-8 space-y-4">
          <h2 className="font-display text-2xl font-bold">Supported Website Builds</h2>
          <ul className="space-y-2.5 text-sm text-[var(--text-secondary)]">
            {[
              'High-converting product & launch landing pages',
              'Headless Shopify, WooCommerce & custom e-commerce storefronts',
              'Full-stack React, Next.js, and SaaS web applications',
              'WordPress / headless CMS editorial sites & redesigns',
              'Technical SEO, Core Web Vitals & WCAG accessibility audits',
            ].map((li) => (
              <li key={li} className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[var(--semantic-success)] shrink-0 mt-0.5" />
                <span>{li}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-8 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <Badge tone="accent">Client Testimonial</Badge>
            <p className="text-base leading-relaxed">
              "Within 48 hours on WebSmith we hired Marcus and shipped our headless Next.js storefront two weeks early. Milestone escrow gave our studio complete confidence."
            </p>
          </div>
          <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
            <span className="font-bold">Elena Vance · Vance Architecture Studio (New York)</span>
            <span className="font-mono font-bold text-[var(--accent-text)]">5.0 ★</span>
          </div>
        </Card>
      </section>
    </div>
  );
}

export function ForDevelopersPage() {
  return (
    <div className="space-y-14">
      <PageHero3D
        badge="For Web Engineers"
        title="Build flagship web products for global clients with guaranteed payouts."
        subtitle="Skip the race-to-the-bottom bidding wars. Apply to funded briefs, collaborate in structured project rooms, and get paid automatically via Stripe Connect."
        primaryCta={{ label: 'Apply as a Developer', to: '/signup?role=developer' }}
        secondaryCta={{ label: 'Browse Open Briefs', to: '/browse' }}
      />

      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          {
            icon: CreditCard,
            title: 'Funded Escrow Before You Code',
            desc: 'Work starts only after the client funds escrow. No more chasing overdue invoices across borders.',
          },
          {
            icon: Award,
            title: 'Reputation & Trust Badges',
            desc: 'Your 1–5 star reviews, completion rate, and response time combine into a transparent Reputation Score.',
          },
          {
            icon: Scale,
            title: 'Revision & Dispute Protection',
            desc: 'Configurable revision round limits prevent scope creep, and admin arbitration protects fair work.',
          },
        ].map((item) => (
          <Card key={item.title} className="space-y-3">
            <item.icon className="w-6 h-6 text-[var(--accent-text)]" />
            <h3 className="font-display text-xl font-bold">{item.title}</h3>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{item.desc}</p>
          </Card>
        ))}
      </section>

      <Card className="p-8 space-y-4">
        <h2 className="font-display text-2xl font-bold">How Developer Reputation Score Works</h2>
        <p className="text-sm text-[var(--text-secondary)]">
          Every completed project updates your public ranking and unlocks badges like <strong>Vetted Smith</strong>, <strong>Top Rated</strong>, <strong>Fast Responder</strong>, and <strong>Master Builder</strong>:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div className="p-4 rounded-xl bg-[var(--bg-subtle)]">
            <div className="font-mono text-2xl font-bold text-[var(--accent-text)]">60%</div>
            <div className="text-xs font-bold mt-1">Verified Client Ratings</div>
          </div>
          <div className="p-4 rounded-xl bg-[var(--bg-subtle)]">
            <div className="font-mono text-2xl font-bold text-[var(--accent-text)]">25%</div>
            <div className="text-xs font-bold mt-1">Project Completion Rate</div>
          </div>
          <div className="p-4 rounded-xl bg-[var(--bg-subtle)]">
            <div className="font-mono text-2xl font-bold text-[var(--accent-text)]">15%</div>
            <div className="text-xs font-bold mt-1">Average Response Speed</div>
          </div>
        </div>
      </Card>
    </div>
  );
}

export function FeaturesPage() {
  const features = [
    {
      icon: ShieldCheck,
      title: 'Milestone & Full Escrow',
      desc: 'Stripe Connect holds client deposits securely and supports both partial milestone releases and final approval payouts.',
    },
    {
      icon: MessageSquare,
      title: 'Real-Time WebSocket Chatrooms',
      desc: 'Typing indicators, online/offline presence, read receipts, image/file attachments, emoji picker, link previews, and automatic system status logs.',
    },
    {
      icon: UserCheck,
      title: 'Strict Role-Based Access & Vetting',
      desc: 'Separate Client, Developer, and Admin workspaces. Developers must be admin-approved before bidding.',
    },
    {
      icon: Globe,
      title: '8+ Currencies & Timezone Sync',
      desc: 'Live FX conversion across USD, EUR, GBP, CAD, AUD, CHF, SGD, and JPY with Intl timezone-aware timestamps.',
    },
    {
      icon: Scale,
      title: 'Admin Dispute Arbitration',
      desc: 'Frozen escrow disputes give admins full transcript and deliverable access to rule refund, release, or 50/50 split.',
    },
    {
      icon: Lock,
      title: 'Enterprise Security & GDPR',
      desc: 'Helmet headers, rate limiting, CSRF protection, AES-256-GCM encryption, virus-scanned uploads, and 1-click GDPR data export/deletion.',
    },
  ];

  return (
    <div className="space-y-12">
      <PageHero3D
        badge="Platform Capabilities"
        title="Every primitive for international website contracting."
        subtitle="Built from the ground up with PostgreSQL transactions, idempotent Stripe webhooks, WebSockets, and a strict job state machine."
        primaryCta={{ label: 'Get Started', to: '/signup' }}
        secondaryCta={{ label: 'View Pricing', to: '/pricing' }}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {features.map((f) => (
          <Card key={f.title} className="space-y-3">
            <div className="h-10 w-10 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center">
              <f.icon className="w-5 h-5" />
            </div>
            <h2 className="font-display text-xl font-bold">{f.title}</h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{f.desc}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function PricingPage() {
  const { currency, currencies } = useApp();
  const [budgetUsd, setBudgetUsd] = useState('3000');
  const [promo, setPromo] = useState('FORGE15');

  const baseCents = Math.max(5000, Math.round(Number(budgetUsd || 0) * 100));
  const discountCents =
    promo.trim().toUpperCase() === 'FORGE15'
      ? Math.round(baseCents * 0.15)
      : promo.trim().toUpperCase() === 'WELCOME100' && baseCents >= 100000
      ? 10000
      : 0;
  const clientTotalCents = Math.max(0, baseCents - discountCents);
  const feeCents = Math.round(baseCents * 0.1);
  const devPayoutCents = baseCents - feeCents;

  return (
    <div className="space-y-12">
      <PageHero3D
        badge="Transparent Pricing"
        title="Simple 10% platform commission. Free to post and browse."
        subtitle="No monthly subscriptions or hidden agency markups. Calculate your exact escrow deposit and developer payout below."
        primaryCta={{ label: 'Post a Project Free', to: '/signup?role=client' }}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <Card className="lg:col-span-7 p-8 space-y-6">
          <h2 className="font-display text-2xl font-bold">Interactive Escrow & Payout Calculator</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Project Budget (USD)"
              type="number"
              min="50"
              value={budgetUsd}
              onChange={(e) => setBudgetUsd(e.target.value)}
            />
            <Select label="Promo Code" value={promo} onChange={(e) => setPromo(e.target.value)}>
              <option value="">None</option>
              <option value="FORGE15">FORGE15 (15% off client escrow)</option>
              <option value="WELCOME100">WELCOME100 ($100 off $1,000+)</option>
            </Select>
          </div>

          <div className="rounded-xl bg-[var(--bg-subtle)] p-5 space-y-3 text-sm">
            <div className="flex justify-between">
              <span>Agreed Project Scope</span>
              <span className="font-mono font-bold">{formatMoney(baseCents, 'USD', currency, currencies)}</span>
            </div>
            {discountCents > 0 && (
              <div className="flex justify-between text-[var(--semantic-success)]">
                <span>Promo Discount ({promo})</span>
                <span className="font-mono font-bold">-{formatMoney(discountCents, 'USD', currency, currencies)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-base pt-2 border-t border-[var(--border-subtle)]">
              <span>Client Pays at Escrow Checkout</span>
              <span className="font-mono text-[var(--accent-text)]">
                {formatMoney(clientTotalCents, 'USD', currency, currencies)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-[var(--text-muted)] pt-2">
              <span>Platform Commission (10% on release)</span>
              <span className="font-mono">-{formatMoney(feeCents, 'USD', currency, currencies)}</span>
            </div>
            <div className="flex justify-between font-bold">
              <span>Developer Receives via Stripe Connect</span>
              <span className="font-mono text-[var(--semantic-success)]">
                {formatMoney(devPayoutCents, 'USD', currency, currencies)}
              </span>
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-5 p-8 space-y-4">
          <h3 className="font-display text-xl font-bold">Included in Every Contract</h3>
          <ul className="space-y-3 text-sm text-[var(--text-secondary)]">
            {[
              'Unlimited project briefs & applicant reviews',
              'Stripe Connect escrow holding & milestone splits',
              'Real-time WebSocket chat & file storage',
              'Automated receipts & downloadable payout statements',
              'Impartial admin dispute arbitration',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[var(--semantic-success)] shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

const EXTENDED_FAQS = [
  {
    cat: 'Escrow & Payments',
    q: 'How does WebSmith escrow protect both clients and developers?',
    a: 'Clients fund escrow via Stripe before work begins. Funds remain held by the platform until the client approves the deliverable (or the 7-day auto-release window expires), protecting developers from non-payment and clients from undelivered work.',
  },
  {
    cat: 'Escrow & Payments',
    q: 'What happens if the client does not respond after delivery?',
    a: 'When a developer submits a deliverable, an auto-release timer starts. If the client does not approve or request revisions within the review window, escrow funds automatically release to the developer.',
  },
  {
    cat: 'For Clients',
    q: 'Can I request revisions before releasing payment?',
    a: 'Yes. Every project includes configurable revision rounds (default 3). While in Awaiting Approval, you can request structured revisions or open a dispute if deliverables fail to meet the agreed scope.',
  },
  {
    cat: 'For Developers',
    q: 'Why must my developer profile be approved by an admin?',
    a: 'Admin vetting keeps marketplace quality high and ensures clients only receive proposals from verified engineers with genuine portfolios and payout readiness.',
  },
  {
    cat: 'Security & Legal',
    q: 'How are files, sessions, and GDPR rights handled?',
    a: 'Uploaded attachments pass size/MIME checks and threat scanning. Sensitive tokens use AES-256-GCM encryption, sessions use CSRF + rate limiting, and any user can export or delete/anonymize their account data from their Profile page.',
  },
];

export function FaqPage() {
  const [cat, setCat] = useState('All');
  const [openIdx, setOpenIdx] = useState(0);

  const cats = ['All', 'Escrow & Payments', 'For Clients', 'For Developers', 'Security & Legal'];
  const items = cat === 'All' ? EXTENDED_FAQS : EXTENDED_FAQS.filter((f) => f.cat === cat);

  return (
    <div className="space-y-10">
      <PageHero3D
        badge="Help & Trust Center"
        title="Frequently Asked Questions"
        subtitle="Everything you need to know about WebSmith escrow, developer vetting, multi-currency FX, and dispute resolution."
        primaryCta={{ label: 'Create an Account', to: '/signup' }}
      />

      <div className="flex flex-wrap gap-2">
        {cats.map((c) => (
          <button
            key={c}
            onClick={() => {
              setCat(c);
              setOpenIdx(0);
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
              cat === c
                ? 'bg-[var(--accent)] text-[#080A0F] border-[var(--accent)]'
                : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="space-y-3 max-w-4xl">
        {items.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <Card key={item.q} padding="p-0" className="overflow-hidden">
              <button
                onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                className="w-full px-5 py-4 flex items-center justify-between text-left font-bold text-sm cursor-pointer hover:bg-[var(--bg-subtle)]"
              >
                <span>{item.q}</span>
                <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="px-5 pb-4 text-sm text-[var(--text-secondary)] leading-relaxed"
                  >
                    {item.a}
                  </motion.div>
                )}
              </AnimatePresence>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
