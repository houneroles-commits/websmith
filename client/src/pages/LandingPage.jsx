import React, { useEffect, useState } from 'react';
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
} from 'lucide-react';
import { Button, Card, Badge, StatusPill, Avatar } from '../components/UI.jsx';
import { Interactive3DBackground } from '../components/Interactive3DBackground.jsx';
import { useApp } from '../context/AppContext.jsx';
import { apiRequest } from '../lib/api.js';
import { formatMoney, formatDateTime, PROJECT_TYPE_LABELS } from '../lib/format.js';

const revealProps = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] },
};

const HOW_IT_WORKS_STEPS = [
  { step: '01', title: 'Post a job', desc: 'Define scope, stack, deadline, and budget in your currency.', icon: FileText },
  { step: '02', title: 'Receive proposals', desc: 'Vetted developers apply with timelines, portfolios, and pricing.', icon: Users },
  { step: '03', title: 'Hire your smith', desc: 'Shortlist candidates, chat in real time, and lock in terms.', icon: UserCheck },
  { step: '04', title: 'Fund escrow', desc: 'Deposit milestone or full escrow securely via Stripe Connect.', icon: CreditCard },
  { step: '05', title: 'Collaborate in chat', desc: 'Share files, previews, and milestone updates in one room.', icon: MessageSquare },
  { step: '06', title: 'Approve delivery', desc: 'Review staging builds, request revisions, or approve work.', icon: CheckCircle2 },
  { step: '07', title: 'Payment released', desc: 'Funds disburse to the developer minus transparent platform fee.', icon: Rocket },
];

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Escrow Protection',
    desc: 'Client funds are held safely by the platform and never released until work is approved or auto-release expires.',
  },
  {
    icon: UserCheck,
    title: 'Admin-Vetted Developers',
    desc: 'Every developer profile, portfolio, and payout account is reviewed by an admin before they can bid on projects.',
  },
  {
    icon: MessageSquare,
    title: 'Real-Time Project Chat',
    desc: 'Live WebSocket rooms with typing indicators, online presence, read receipts, file sharing, and system status updates.',
  },
  {
    icon: Layers,
    title: 'Milestone Payments',
    desc: 'Break complex web builds into funded milestones with partial releases as each phase passes review.',
  },
  {
    icon: Star,
    title: 'Ratings & Reputation',
    desc: 'Verified 1–5 star reviews, completion rates, and response speed feed into developer rankings and trust badges.',
  },
  {
    icon: Scale,
    title: 'Fair Dispute Resolution',
    desc: 'Either party can freeze escrow and request admin arbitration with full chat and deliverable inspection.',
  },
];

const FAQS = [
  {
    q: 'How does Websmith escrow protect both clients and developers?',
    a: 'Clients fund escrow via Stripe before work begins, guaranteeing the budget exists. Funds remain held by the platform until the client approves the deliverable (or the review window auto-releases), protecting developers from non-payment.',
  },
  {
    q: 'What currencies and timezones are supported?',
    a: 'Websmith serves international clients and developers worldwide. You can browse and display budgets in USD, EUR, GBP, CAD, AUD, CHF, SGD, and JPY with live conversion, and all deadlines and messages adapt to your local timezone.',
  },
  {
    q: 'What are the platform fees?',
    a: 'Posting a job is free. A transparent 10% platform commission is deducted from the developer payout upon approval, covering Stripe Connect international payouts, escrow protection, and dispute arbitration.',
  },
  {
    q: 'How are developers vetted?',
    a: 'Developers submit their portfolio, tech stack, hourly rate, and payout verification. An admin reviews and approves each profile before the developer can apply to live projects.',
  },
];

export function LandingPage() {
  const { user, currency, currencies } = useApp();
  const [openJobs, setOpenJobs] = useState([]);
  const [developers, setDevelopers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    apiRequest('/api/jobs?status=open&limit=6')
      .then((d) => setOpenJobs(d.jobs || []))
      .catch(() => {});
    apiRequest('/api/marketplace/developers')
      .then((d) => setDevelopers((d.developers || []).slice(0, 3)))
      .catch(() => {});
    apiRequest('/api/marketplace/categories')
      .then((d) => setCategories(d.categories || []))
      .catch(() => {});
  }, []);

  // Real-time update when a new job is posted anywhere on the platform
  useEffect(() => {
    const onNewJob = (e) => {
      setOpenJobs((prev) => [e.detail, ...prev].slice(0, 6));
    };
    window.addEventListener('ws:job_created', onNewJob);
    return () => window.removeEventListener('ws:job_created', onNewJob);
  }, []);

  const topDev = developers[0];
  const topJob = openJobs[0];

  return (
    <div className="flex flex-col">
      {/* Hero Section with Interactive 3D Background */}
      <section className="hero-ambient relative overflow-hidden border-b border-[var(--border-subtle)]">
        <Interactive3DBackground density={42} />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-8 py-14 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6 flex flex-col gap-6"
          >
            <Link
              to="/how-it-works"
              className="group inline-flex items-center gap-2.5 self-start pl-2 pr-3.5 py-1.5 rounded-full bg-[var(--bg-surface)]/95 border border-[var(--accent)]/35 shadow-sm hover:border-[var(--accent)] transition-all"
            >
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)] font-mono text-[10px] font-bold uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--semantic-success-dot)] animate-pulse" />
                Live Escrow
              </span>
              <span className="text-xs font-medium text-[var(--text-primary)]">
                Global Website Craft & Escrow Marketplace
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-[var(--accent-text)] group-hover:translate-x-0.5 transition-transform" />
            </Link>

            {/* Signature WebSmith Typographic Title Lockup */}
            <div className="py-1 select-none" aria-label="WebSmith — Innovative Industry">
              <div className="flex items-baseline leading-none">
                <span className="font-brand-serif text-5xl sm:text-6xl font-semibold tracking-[-0.02em] text-[var(--accent)]">
                  Web
                </span>
                <span className="font-brand-script text-6xl sm:text-7xl text-[var(--accent)] -ml-1">
                  Smith
                </span>
              </div>
              <div className="mt-2 text-[11px] sm:text-xs font-semibold uppercase tracking-[0.32em] text-[var(--text-primary)]">
                INNOVATIVE INDUSTRY
              </div>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-[44px] font-bold leading-[1.1] tracking-[-0.03em]">
              Great ideas deserve{' '}
              <span className="text-[var(--accent-text)]">great developers</span>.
            </h1>

            <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-xl leading-relaxed">
              Post your website project, hire admin-vetted international engineers, collaborate in real-time project rooms, and pay safely through milestone escrow.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link to={user?.role === 'client' ? '/client/post-job' : '/signup?role=client'}>
                <Button size="lg" variant="primary">
                  Hire a developer
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link to={user?.role === 'developer' ? '/developer/jobs' : '/signup?role=developer'}>
                <Button size="lg" variant="outline">
                  Become a developer
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-3 text-xs text-[var(--text-secondary)]">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[var(--accent-text)]" />
                <span>Admin-vetted international engineers</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[var(--accent-text)]" />
                <span>Milestone escrow via Stripe Connect</span>
              </div>
            </div>
          </motion.div>

          {/* Animated Live Talent Match Composition */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-6"
          >
            <div className="bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-2xl p-5 flex flex-col gap-4 shadow-sm">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3.5">
                <span className="text-xs font-semibold">Live Talent Match</span>
                <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-[var(--semantic-success-bg)] text-[var(--semantic-success)] font-medium">
                  {developers.length || 2} Smiths Online
                </span>
              </div>

              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <Avatar name={topDev?.full_name || 'Marcus Lindqvist'} src={topDev?.avatar_url} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-sm truncate">
                        {topDev?.full_name || 'Marcus Lindqvist'}
                      </p>
                      <span className="w-2 h-2 rounded-full bg-[var(--semantic-success)] shrink-0" />
                    </div>
                    <p className="text-xs text-[var(--text-muted)] truncate">
                      {topDev?.headline || 'Principal Full-Stack Engineer'} • {topDev?.country || 'SE'}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-sm font-bold tabular-nums">
                    {formatMoney(topDev?.hourly_rate_cents || 11500, 'USD', currency, currencies)}/hr
                  </p>
                  <p className="font-mono text-[11px] text-[var(--accent-text)]">
                    {(topDev?.skills || ['React', 'Next.js', 'Stripe']).slice(0, 3).join(' · ')}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-center gap-3 py-0.5">
                <span className="h-px flex-1 bg-[var(--border-subtle)]" />
                <span className="font-mono text-[11px] text-[var(--text-muted)] px-2.5 py-1 rounded bg-[var(--bg-page)] border border-[var(--border-subtle)]">
                  Matched to active brief
                </span>
                <span className="h-px flex-1 bg-[var(--border-subtle)]" />
              </div>

              <div className="bg-[var(--bg-surface)] border border-[var(--accent)]/50 rounded-xl p-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold text-[var(--accent-text)] uppercase tracking-wider">
                      Active Project Escrow
                    </p>
                    <p className="font-bold text-sm mt-0.5">
                      {topJob?.title || 'Architectural Studio Portfolio & Case Study CMS'}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-bold tabular-nums shrink-0">
                    {formatMoney(topJob?.budget_max_cents || 550000, topJob?.currency || 'USD', currency, currencies)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                  <div className="flex items-center gap-1.5">
                    {(topJob?.skills || ['Next.js', 'TypeScript']).slice(0, 3).map((s) => (
                      <span
                        key={s}
                        className="font-mono text-[11px] px-2 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)]"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                  <span className="text-xs font-semibold text-[var(--semantic-success)]">
                    Escrow Protected
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Vetted Engineers Strip */}
      <motion.section {...revealProps} className="max-w-7xl w-full mx-auto px-4 sm:px-8 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-3xl font-bold">Vetted Web Smiths</h2>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              Every developer is reviewed for code quality, portfolio depth, and payout readiness.
            </p>
          </div>
          <Link to="/developers" className="text-sm font-semibold text-[var(--accent-text)] hover:underline">
            Explore all developers →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {developers.map((dev) => (
            <Link key={dev.user_id} to={`/developers/${dev.user_id}`}>
              <Card className="h-full hover:border-[var(--accent)] transition-colors flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={dev.full_name} src={dev.avatar_url} />
                      <div>
                        <div className="font-bold text-base">{dev.full_name}</div>
                        <div className="text-xs text-[var(--text-muted)]">
                          {dev.country} • {dev.timezone}
                        </div>
                      </div>
                    </div>
                    <Badge tone="success">Available</Badge>
                  </div>
                  <p className="text-xs font-semibold">{dev.headline}</p>
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2">{dev.bio}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(dev.skills || []).slice(0, 4).map((s) => (
                      <span
                        key={s}
                        className="font-mono text-[11px] px-2 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)]"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
                  <span className="font-mono font-bold">
                    {formatMoney(dev.hourly_rate_cents, 'USD', currency, currencies)}/hr
                  </span>
                  <span className="font-mono text-[var(--accent-text)]">
                    {Number(dev.avg_rating || 0).toFixed(1)} ★ ({dev.total_reviews || 0})
                  </span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </motion.section>

      {/* How It Works (7-Step Flow) */}
      <motion.section
        {...revealProps}
        id="how-it-works"
        className="bg-[var(--bg-subtle)] border-y border-[var(--border-subtle)] py-16"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl sm:text-4xl font-bold">How Websmith works</h2>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] mt-2">
                One continuous, state-machine-enforced workflow from project brief to final escrow payout.
              </p>
            </div>
            <Link to="/how-it-works" className="text-sm font-semibold text-[var(--accent-text)] hover:underline shrink-0">
              Explore full 7-step guide →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {HOW_IT_WORKS_STEPS.map((item, idx) => (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.04 }}
              >
                <Card className="h-full space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[var(--accent-text)]">
                      STEP {item.step}
                    </span>
                    <item.icon className="w-4 h-4 text-[var(--accent-text)]" />
                  </div>
                  <h3 className="font-display text-lg font-bold">{item.title}</h3>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{item.desc}</p>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </motion.section>

      {/* Live Preview Strip of Open Jobs */}
      <motion.section {...revealProps} id="featured-projects" className="max-w-7xl w-full mx-auto px-4 sm:px-8 py-16 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[var(--accent-text)]">
              <span className="h-2 w-2 rounded-full bg-[var(--accent)] animate-pulse" />
              LIVE OPEN JOBS
            </div>
            <h2 className="font-display text-3xl font-bold mt-1">Recently Posted Projects</h2>
          </div>
          <Link to="/browse" className="text-sm font-semibold text-[var(--accent-text)] hover:underline">
            Browse public job board →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {openJobs.slice(0, 3).map((job) => (
            <Link key={job.id} to={`/jobs/${job.id}`} className="block">
              <Card className="h-full hover:border-[var(--accent)] transition-colors flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone="accent">{PROJECT_TYPE_LABELS[job.project_type] || job.project_type}</Badge>
                    <StatusPill status={job.status} />
                  </div>
                  <h3 className="font-display text-lg font-bold">{job.title}</h3>
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-3">{job.description}</p>
                </div>
                <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
                  <span className="font-mono font-bold text-[var(--accent-text)]">
                    {formatMoney(job.budget_max_cents, job.currency, currency, currencies)}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    {job.applicant_count || 0} proposals • {formatDateTime(job.deadline, user?.timezone, false)}
                  </span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </motion.section>

      {/* For Clients & For Developers */}
      <motion.section {...revealProps} className="max-w-7xl w-full mx-auto px-4 sm:px-8 py-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card id="for-clients" className="space-y-5 p-8">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent-text)]">For Clients</span>
          <h3 className="font-display text-2xl font-bold">Hire with technical confidence</h3>
          <ul className="space-y-3 text-sm text-[var(--text-secondary)]">
            {[
              'Code-reviewed portfolios, certifications, and verified client ratings.',
              'Transparent multi-currency pricing with zero hidden agency markups.',
              'Milestone escrow keeps funds safe until deliverables pass your review.',
              'Dedicated real-time project chatroom with file sharing and activity timeline.',
            ].map((text) => (
              <li key={text} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[var(--semantic-success)] shrink-0 mt-0.5" />
                <span>{text}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link to="/signup?role=client">
              <Button variant="primary">Post a Project Free</Button>
            </Link>
            <Link to="/for-clients">
              <Button variant="outline">Client Guide →</Button>
            </Link>
          </div>
        </Card>

        <Card id="for-developers" className="space-y-5 p-8">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent-text)]">For Developers</span>
          <h3 className="font-display text-2xl font-bold">Build flagship sites on your terms</h3>
          <ul className="space-y-3 text-sm text-[var(--text-secondary)]">
            {[
              'Direct access to international founders and studios with funded budgets.',
              'Guaranteed Stripe Connect payouts upon approval or auto-release window.',
              'Showcase live staging links, GitHub repos, and earn trust badges.',
              'Protected by clear revision limits and impartial admin dispute arbitration.',
            ].map((text) => (
              <li key={text} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[var(--semantic-success)] shrink-0 mt-0.5" />
                <span>{text}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link to="/signup?role=developer">
              <Button variant="outline">Apply as a Smith</Button>
            </Link>
            <Link to="/for-developers">
              <Button variant="ghost">Developer Guide →</Button>
            </Link>
          </div>
        </Card>
      </motion.section>

      {/* Features Grid */}
      <motion.section {...revealProps} id="features" className="max-w-7xl w-full mx-auto px-4 sm:px-8 py-16 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-bold">Built for serious software delivery</h2>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              Every primitive required for international remote contracting.
            </p>
          </div>
          <Link to="/features" className="text-sm font-semibold text-[var(--accent-text)] hover:underline">
            Explore all features →
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((f) => (
            <Card key={f.title} className="space-y-3">
              <div className="h-10 w-10 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center">
                <f.icon className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-bold">{f.title}</h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{f.desc}</p>
            </Card>
          ))}
        </div>
      </motion.section>

      {/* Trust, Security & Pricing */}
      <motion.section
        {...revealProps}
        id="pricing"
        className="bg-[var(--bg-subtle)] border-y border-[var(--border-subtle)] py-16"
      >
        <div id="security" className="max-w-7xl mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <Badge tone="accent">Transparent Pricing</Badge>
            <h2 className="font-display text-3xl font-bold">Simple 10% platform commission. Zero surprises.</h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Posting a project and reviewing proposals is completely free for clients. When work is approved, a 10% platform fee is deducted from the escrow disbursement—covering Stripe Connect payouts, coupon discounts, and 24/7 dispute arbitration.
            </p>
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
              <Badge>AES-256-GCM Encrypted Secrets</Badge>
              <Badge>CSRF & Rate Limiting</Badge>
              <Badge>GDPR Export & Deletion</Badge>
              <Link to="/pricing" className="text-sm font-sans font-semibold text-[var(--accent-text)] hover:underline ml-2">
                Open Fee Calculator →
              </Link>
            </div>
          </div>

          <Card className="p-8 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
              <div>
                <div className="text-xs uppercase tracking-wider text-[var(--text-muted)]">Platform Fee</div>
                <div className="font-display text-4xl font-bold text-[var(--accent-text)]">10%</div>
              </div>
              <Lock className="w-8 h-8 text-[var(--accent-text)]" />
            </div>
            <div className="space-y-2 text-xs text-[var(--text-secondary)]">
              <div className="flex justify-between"><span>Posting & browsing jobs</span><span className="font-mono font-bold">Free</span></div>
              <div className="flex justify-between"><span>Escrow holding & milestone splits</span><span className="font-mono font-bold">Included</span></div>
              <div className="flex justify-between"><span>International payouts (Stripe Connect)</span><span className="font-mono font-bold">Included</span></div>
              <div className="flex justify-between"><span>Promo & coupon engine (try FORGE15)</span><span className="font-mono font-bold">Supported</span></div>
            </div>
          </Card>
        </div>
      </motion.section>

      {/* Testimonials */}
      <motion.section {...revealProps} className="max-w-7xl w-full mx-auto px-4 sm:px-8 py-16 space-y-8">
        <h2 className="font-display text-3xl font-bold">Trusted by international teams</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="p-6 flex flex-col justify-between gap-4">
            <p className="text-base leading-relaxed">
              "Within 48 hours on Websmith we hired Marcus and shipped our headless Next.js storefront two weeks ahead of schedule. Milestone escrow gave our studio complete peace of mind."
            </p>
            <div className="flex items-center justify-between pt-3 border-t border-[var(--border-subtle)] text-xs">
              <div>
                <div className="font-bold">Elena Vance</div>
                <div className="text-[var(--text-muted)]">Principal, Vance Architecture Studio • New York</div>
              </div>
              <span className="font-mono font-bold text-[var(--accent-text)]">5.0 ★</span>
            </div>
          </Card>
          <Card className="p-6 flex flex-col justify-between gap-4">
            <p className="text-base leading-relaxed">
              "Websmith removes the race-to-the-bottom noise. Every brief has a real funded budget, timezone-aware milestones, and automatic payouts straight to my Stripe Connect account."
            </p>
            <div className="flex items-center justify-between pt-3 border-t border-[var(--border-subtle)] text-xs">
              <div>
                <div className="font-bold">Marcus Lindqvist</div>
                <div className="text-[var(--text-muted)]">Principal Full-Stack Smith • Stockholm</div>
              </div>
              <span className="font-mono font-bold text-[var(--accent-text)]">12 Completed</span>
            </div>
          </Card>
        </div>
      </motion.section>

      {/* FAQ Accordion */}
      <motion.section {...revealProps} id="faq" className="max-w-4xl w-full mx-auto px-4 sm:px-8 py-12 space-y-6">
        <h2 className="font-display text-3xl font-bold text-center">Frequently Asked Questions</h2>
        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <Card key={item.q} padding="p-0" className="overflow-hidden">
                <button
                  onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between text-left font-bold text-sm cursor-pointer hover:bg-[var(--bg-subtle)] transition-colors"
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
                      transition={{ duration: 0.2 }}
                      className="px-5 pb-4 text-xs text-[var(--text-secondary)] leading-relaxed"
                    >
                      {item.a}
                    </motion.div>
                  )}
                </AnimatePresence>
              </Card>
            );
          })}
        </div>
      </motion.section>

      {/* Final CTA Banner */}
      <motion.section {...revealProps} className="max-w-7xl w-full mx-auto px-4 sm:px-8 py-12">
        <div className="rounded-2xl bg-[#1C1C1E] text-[#FAF7F2] border border-[var(--border-subtle)] p-8 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="max-w-xl space-y-2">
            <h2 className="font-display text-3xl font-bold">Ready to build with vetted developers?</h2>
            <p className="text-sm text-[#D4D0C8]">
              Start browsing open projects or publish your website scope in under five minutes.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/signup?role=client">
              <Button size="lg" variant="primary">Hire a developer</Button>
            </Link>
            <Link to="/browse">
              <Button
                size="lg"
                variant="secondary"
                className="bg-[#F8F9FC] text-[#0B0F19] hover:bg-white font-semibold shadow-sm border border-white/20"
              >
                Browse Open Jobs
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          </div>
        </div>
      </motion.section>
    </div>
  );
}
