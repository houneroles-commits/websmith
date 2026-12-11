import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Briefcase,
  DollarSign,
  CheckCircle2,
  Clock,
  MessageSquare,
  Upload,
  Download,
  ExternalLink,
  AlertTriangle,
  Star,
} from 'lucide-react';
import {
  Button,
  Card,
  Badge,
  StatusPill,
  Input,
  Textarea,
  Select,
  SkeletonCard,
  EmptyState,
} from '../components/UI.jsx';
import { apiRequest, uploadFile } from '../lib/api.js';
import { useApp } from '../context/AppContext.jsx';
import { formatMoney, formatDateTime, PROJECT_TYPE_LABELS } from '../lib/format.js';

export function DeveloperDashboard() {
  const { user, currency, currencies } = useApp();
  const [recommendedJobs, setRecommendedJobs] = useState([]);
  const [myJobs, setMyJobs] = useState([]);
  const [apps, setApps] = useState([]);
  const [convos, setConvos] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    Promise.all([
      apiRequest('/api/jobs/developer/recommended'),
      apiRequest('/api/jobs?mine=true'),
      apiRequest('/api/jobs/developer/applications'),
      apiRequest('/api/chat/conversations'),
      apiRequest('/api/payments/developer/summary'),
    ])
      .then(([recRes, mineRes, appRes, convoRes, payRes]) => {
        setRecommendedJobs(recRes.jobs || []);
        setMyJobs(mineRes.jobs || []);
        setApps(appRes.applications || []);
        setConvos(convoRes.conversations || []);
        setSummary(payRes);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    window.addEventListener('ws:job_created', load);
    return () => window.removeEventListener('ws:job_created', load);
  }, []);

  const p = user?.profile || {};
  const firstName = (p.full_name || user?.email || 'Smith').split(' ')[0];
  const approvalStatus = p.approval_status;
  const activeContracts = myJobs.filter((j) =>
    ['in_progress', 'awaiting_approval'].includes(j.status)
  );
  const pendingApps = apps.filter((a) => ['pending', 'shortlisted'].includes(a.status));
  const shortlistedApps = apps.filter((a) => a.status === 'shortlisted');
  const unreadMessages = convos.reduce((sum, c) => sum + Number(c.unread_count || 0), 0);

  return (
    <div className="space-y-8">
      {/* Header matching Developer Home reference */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">
            Welcome back, {firstName}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            {activeContracts.length} active project{activeContracts.length === 1 ? '' : 's'} in progress ·{' '}
            {recommendedJobs.length} open briefs match your stack.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <Link to={`/developers/${user?.id}`}>
            <Button variant="outline">View Public Profile</Button>
          </Link>
          <Link to="/developer/jobs">
            <Button variant="primary">Browse Projects</Button>
          </Link>
        </div>
      </div>

      {approvalStatus !== 'approved' && (
        <Card className="border-[var(--semantic-warning)] bg-[var(--semantic-warning-bg)]">
          <div className="text-sm font-bold text-[var(--semantic-warning)]">
            Profile Status: {approvalStatus === 'rejected' ? 'Needs Updates' : 'Pending Admin Approval'}
          </div>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Complete your portfolio and payout details. Once approved by an admin, you can apply to open projects.
          </p>
        </Card>
      )}

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card padding="p-5">
          <div className="text-xs font-medium text-[var(--text-secondary)]">Total Earned</div>
          <div className="font-mono text-2xl font-bold mt-1.5">
            {formatMoney(summary?.earnedCents || 0, 'USD', currency, currencies)}
          </div>
          <div className="text-xs text-[var(--semantic-success)] font-medium mt-1">Paid via Stripe Connect</div>
        </Card>
        <Card padding="p-5">
          <div className="text-xs font-medium text-[var(--text-secondary)]">Funded in Escrow</div>
          <div className="font-mono text-2xl font-bold mt-1.5">
            {formatMoney(summary?.inEscrowCents || 0, 'USD', currency, currencies)}
          </div>
          <div className="text-xs text-[var(--text-muted)] mt-1">
            Across {activeContracts.length} active contract{activeContracts.length === 1 ? '' : 's'}
          </div>
        </Card>
        <Card padding="p-5">
          <div className="text-xs font-medium text-[var(--text-secondary)]">Submitted Proposals</div>
          <div className="font-display text-2xl font-bold mt-1.5">{pendingApps.length} pending</div>
          <div className="text-xs text-[var(--accent-text)] font-medium mt-1">
            {shortlistedApps.length} shortlisted for chat
          </div>
        </Card>
        <Card padding="p-5">
          <div className="text-xs font-medium text-[var(--text-secondary)]">Client Rating</div>
          <div className="font-mono text-2xl font-bold mt-1.5">
            {Number(p.avg_rating || 0).toFixed(1)} ★
          </div>
          <div className="text-xs text-[var(--text-muted)] mt-1">
            {p.total_reviews || 0} verified reviews · Score {Math.round(p.reputation_score || 0)}
          </div>
        </Card>
      </div>

      {/* 12-Col Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 Cols: Active Projects + Recommended Projects */}
        <div className="lg:col-span-8 space-y-8">
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Active Projects</h2>
              <span className="text-xs font-mono text-[var(--text-muted)]">
                {activeContracts.length} ongoing
              </span>
            </div>

            {loading ? (
              <SkeletonCard lines={4} />
            ) : activeContracts.length === 0 ? (
              <EmptyState
                title="No active projects"
                description="Apply to open projects below to start building and earning through escrow."
              />
            ) : (
              activeContracts.map((j) => {
                const progressPct = j.status === 'awaiting_approval' ? 90 : 55;
                return (
                  <Card key={j.id} padding="p-5" className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Badge tone="accent">{j.client_company || j.client_name || 'Client'}</Badge>
                          <span className="text-xs font-mono text-[var(--text-muted)]">
                            Due {formatDateTime(j.deadline, user?.timezone, false)}
                          </span>
                        </div>
                        <Link to={`/developer/jobs/${j.id}`} className="block font-display text-base font-bold hover:text-[var(--accent-text)]">
                          {j.title}
                        </Link>
                        <div className="text-xs text-[var(--text-muted)]">
                          Status: {j.status.replace('_', ' ')}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-sm font-bold">
                          {formatMoney(j.budget_max_cents, j.currency, currency, currencies)}
                        </div>
                        <div className="text-xs font-medium text-[var(--semantic-success)]">Escrow Funded</div>
                      </div>
                    </div>

                    <div className="h-1.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--accent)] transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-xs text-[var(--text-muted)]">
                        Client: {j.client_name}
                      </span>
                      <div className="flex gap-2">
                        <Link to="/messages">
                          <Button size="sm" variant="outline">Message Client</Button>
                        </Link>
                        <Link to={`/developer/jobs/${j.id}`}>
                          <Button size="sm" variant={j.status === 'in_progress' ? 'primary' : 'outline'}>
                            {j.status === 'in_progress' ? 'Submit Deliverable' : 'Open Workspace'}
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </Card>
                );
              })
            )}
          </section>

          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Recommended Projects</h2>
              <span className="text-xs font-medium text-[var(--accent-text)]">Matched to your stack</span>
            </div>

            {recommendedJobs.slice(0, 4).map((j) => (
              <Card key={j.id} padding="p-5" className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge>{PROJECT_TYPE_LABELS[j.project_type] || j.project_type}</Badge>
                      {j.skill_match_count > 0 && (
                        <Badge tone="accent">{j.skill_match_count} skill match</Badge>
                      )}
                    </div>
                    <h3 className="font-display text-base font-bold pt-1">{j.title}</h3>
                  </div>
                  <span className="font-mono text-sm font-bold shrink-0">
                    {formatMoney(j.budget_max_cents, j.currency, currency, currencies)}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] line-clamp-2">{j.description}</p>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex flex-wrap gap-1.5">
                    {(j.skills || []).slice(0, 4).map((s) => (
                      <span
                        key={s}
                        className="font-mono text-[11px] px-2 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)]"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                  <Link to={`/developer/jobs/${j.id}`}>
                    <Button size="sm" variant="primary">Submit Proposal</Button>
                  </Link>
                </div>
              </Card>
            ))}
          </section>
        </div>

        {/* Right 4 Cols: Messages + Payouts & Availability */}
        <div className="lg:col-span-4 space-y-6">
          <Card padding="p-5" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold">Messages</h2>
              <Badge tone="accent">{unreadMessages} unread</Badge>
            </div>
            <div className="space-y-3">
              {convos.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">No project messages yet.</p>
              ) : (
                convos.slice(0, 4).map((c) => (
                  <Link
                    key={c.id}
                    to={`/messages/${c.id}`}
                    className="block pb-3 last:pb-0 border-b last:border-b-0 border-[var(--border-subtle)] hover:opacity-80"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold flex items-center gap-1.5">
                        {c.unread_count > 0 && (
                          <span className="w-2 h-2 rounded-full bg-[var(--accent)]" />
                        )}
                        {c.client_name}
                      </span>
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">
                        {c.job_status}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] truncate mt-1">
                      {c.last_message || c.job_title}
                    </p>
                  </Link>
                ))
              )}
            </div>
          </Card>

          <Card padding="p-5" className="space-y-4">
            <h2 className="font-display text-base font-bold">Payouts & Availability</h2>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold">
                  {p.stripe_account_id ? `Stripe (${p.stripe_account_id.slice(0, 12)}…)` : 'Stripe Connect'}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">International escrow payout</div>
              </div>
              <Badge tone={p.stripe_onboarding_complete ? 'success' : 'warning'}>
                {p.stripe_onboarding_complete ? 'Primary' : 'Setup'}
              </Badge>
            </div>
            <div className="space-y-2 text-xs pt-1">
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Availability</span>
                <span className="font-mono font-bold capitalize">{p.availability || 'available'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Hourly Rate</span>
                <span className="font-mono font-bold">
                  {formatMoney(p.hourly_rate_cents || 7500, 'USD', currency, currencies)}/hr
                </span>
              </div>
            </div>
            <Link to="/developer/profile" className="block">
              <Button variant="outline" size="sm" className="w-full">
                Manage Profile & Rates
              </Button>
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}

export function DeveloperProfilePage() {
  const { user, refreshMe, pushToast } = useApp();
  const p = user?.profile || {};
  const [fullName, setFullName] = useState(p.full_name || '');
  const [headline, setHeadline] = useState(p.headline || '');
  const [bio, setBio] = useState(p.bio || '');
  const [country, setCountry] = useState(p.country || 'US');
  const [hourlyRateUsd, setHourlyRateUsd] = useState(String((p.hourly_rate_cents || 7500) / 100));
  const [availability, setAvailability] = useState(p.availability || 'available');
  const [skillsText, setSkillsText] = useState((p.skills || []).map((s) => s.name).join(', '));
  const [portfolioUrl, setPortfolioUrl] = useState((p.portfolio_links || [])[0] || '');
  const [certificationsText, setCertificationsText] = useState((p.certifications || []).join(', '));
  const [languagesText, setLanguagesText] = useState((p.languages || ['English']).join(', '));
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/account/developer-profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName,
          headline,
          bio,
          country,
          hourlyRateCents: Math.round(Number(hourlyRateUsd) * 100),
          availability,
          portfolioLinks: portfolioUrl ? [portfolioUrl] : [],
          certifications: certificationsText.split(',').map((s) => s.trim()).filter(Boolean),
          languages: languagesText.split(',').map((s) => s.trim()).filter(Boolean),
          skills: skillsText.split(',').map((s) => s.trim()).filter(Boolean),
        }),
      });
      await refreshMe();
      pushToast('Profile updated', 'Your developer profile has been saved.');
    } finally {
      setSaving(false);
    }
  };

  const handleStripeConnect = async () => {
    const res = await apiRequest('/api/account/developer/stripe-onboarding', { method: 'POST' });
    if (res.mode === 'live' && res.onboardingUrl) {
      window.location.href = res.onboardingUrl;
    } else {
      await refreshMe();
      pushToast('Payouts Connected', `Stripe Connect account ${res.accountId} verified.`);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Developer Profile & Payouts</h1>
        <Badge tone={p.approval_status === 'approved' ? 'success' : 'warning'}>
          {p.approval_status || 'pending'}
        </Badge>
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-sm font-bold">Stripe Connect Payout Account</div>
          <div className="text-xs text-[var(--text-muted)]">
            {p.stripe_onboarding_complete
              ? `Connected (${p.stripe_account_id}) — Ready to receive international payouts.`
              : 'Connect your payout account to receive escrow disbursements.'}
          </div>
        </div>
        <Button
          variant={p.stripe_onboarding_complete ? 'outline' : 'primary'}
          onClick={handleStripeConnect}
        >
          {p.stripe_onboarding_complete ? 'Payouts Verified ✓' : 'Setup Stripe Payouts'}
        </Button>
      </Card>

      <Card>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            <Input label="Country Code" value={country} onChange={(e) => setCountry(e.target.value)} required />
            <Input
              label="Hourly Rate (USD)"
              type="number"
              min="10"
              value={hourlyRateUsd}
              onChange={(e) => setHourlyRateUsd(e.target.value)}
            />
            <Select label="Availability" value={availability} onChange={(e) => setAvailability(e.target.value)}>
              <option value="available">Available</option>
              <option value="busy">Busy</option>
              <option value="unavailable">Unavailable</option>
            </Select>
          </div>
          <Input label="Headline" value={headline} onChange={(e) => setHeadline(e.target.value)} />
          <Textarea label="Bio & Craft Philosophy" value={bio} onChange={(e) => setBio(e.target.value)} />
          <Input
            label="Skills & Tech Stack (comma-separated)"
            value={skillsText}
            onChange={(e) => setSkillsText(e.target.value)}
          />
          <Input
            label="Primary Portfolio URL"
            value={portfolioUrl}
            onChange={(e) => setPortfolioUrl(e.target.value)}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Certifications (comma-separated)"
              value={certificationsText}
              onChange={(e) => setCertificationsText(e.target.value)}
            />
            <Input
              label="Languages (comma-separated)"
              value={languagesText}
              onChange={(e) => setLanguagesText(e.target.value)}
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Developer Profile'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

export function DeveloperApplicationsPage() {
  const { user, currency, currencies } = useApp();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/api/jobs/developer/applications')
      .then((d) => setApplications(d.applications || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold">Application Tracker & History</h1>
      {loading ? (
        <SkeletonCard />
      ) : applications.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No applications submitted yet"
          description="Browse open website projects and submit a tailored proposal."
          action={
            <Link to="/developer/jobs">
              <Button>Find Work</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {applications.map((app) => (
            <Link key={app.id} to={`/developer/jobs/${app.job_id}`} className="block">
              <Card className="hover:border-[var(--accent)] transition-colors">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge
                        tone={
                          app.status === 'accepted'
                            ? 'success'
                            : app.status === 'rejected'
                            ? 'error'
                            : 'accent'
                        }
                      >
                        {app.status}
                      </Badge>
                      <StatusPill status={app.job_status} />
                    </div>
                    <h3 className="font-display text-lg font-bold mt-2">{app.job_title}</h3>
                    <div className="text-xs text-[var(--text-muted)]">
                      {app.client_company || app.client_name} • Est. {app.estimated_days} days
                    </div>
                  </div>
                  <div className="font-mono text-sm font-bold text-[var(--accent-text)]">
                    {formatMoney(app.proposed_price_cents, app.currency, currency, currencies)}
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function DeveloperJobDetailPage() {
  const { id } = useParams();
  const { user, currency, currencies, pushToast } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Application form
  const [coverMessage, setCoverMessage] = useState('');
  const [proposedUsd, setProposedUsd] = useState('2500');
  const [estimatedDays, setEstimatedDays] = useState('14');

  // Delivery form
  const [previewUrl, setPreviewUrl] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [deliveryFiles, setDeliveryFiles] = useState([]);
  const [disputeReason, setDisputeReason] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest(`/api/jobs/${id}`);
      setData(res);
      if (res.job) {
        setProposedUsd(String(Math.round(res.job.budget_max_cents / 100)));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const handleApply = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest(`/api/jobs/${id}/apply`, {
        method: 'POST',
        body: JSON.stringify({
          coverMessage,
          proposedPriceCents: Math.round(Number(proposedUsd) * 100),
          currency: data.job.currency,
          estimatedDays: Number(estimatedDays),
        }),
      });
      pushToast('Proposal submitted!', 'The client has been notified.');
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeliver = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest(`/api/jobs/${id}/deliver`, {
        method: 'POST',
        body: JSON.stringify({
          previewUrl,
          repoUrl,
          notes: deliveryNotes,
          files: deliveryFiles,
        }),
      });
      pushToast('Deliverable submitted!', 'Awaiting client approval.');
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await uploadFile(file);
    setDeliveryFiles((prev) => [...prev, { name: file.name, url: res.url }]);
  };

  if (loading) return <SkeletonCard lines={5} />;
  if (!data?.job) return <EmptyState title="Job not found" description="It may have been removed." />;

  const { job, applications, deliverables, revisions, events, conversationId } = data;
  const myApp = applications?.[0];
  const isHired = job.hired_developer_id === user?.id;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <StatusPill status={job.status} />
            <Badge>{PROJECT_TYPE_LABELS[job.project_type] || job.project_type}</Badge>
          </div>
          <h1 className="font-display text-3xl font-bold mt-2">{job.title}</h1>
          <div className="text-xs text-[var(--text-muted)] mt-1">
            Client: {job.client_company || job.client_name} ({job.client_timezone}) • Budget:{' '}
            <span className="font-mono font-bold text-[var(--text-primary)]">
              {formatMoney(job.budget_max_cents, job.currency, currency, currencies)}
            </span>
          </div>
        </div>

        {conversationId && (
          <Link to={`/messages/${conversationId}`}>
            <Button variant="outline">
              <MessageSquare className="w-4 h-4" />
              Project Chatroom
            </Button>
          </Link>
        )}
      </div>

      {error && (
        <div className="rounded-xl bg-[var(--semantic-error-bg)] text-[var(--semantic-error)] p-3 text-xs">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="space-y-3">
            <h2 className="font-display text-xl font-bold">Project Brief</h2>
            <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap">{job.description}</p>
            <div className="flex flex-wrap gap-1.5">
              {(job.skills || []).map((s) => (
                <Badge key={s}>{s}</Badge>
              ))}
            </div>
          </Card>

          {/* Prompt logged-out visitors to sign up or log in to apply */}
          {!user && ['open', 'in_review'].includes(job.status) && (
            <Card className="border-[var(--accent)] bg-[var(--accent-soft)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-sm font-bold">Interested in building this project?</div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Sign up as a developer or log in to submit your proposal and timeline.
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                <Link to="/login">
                  <Button variant="outline" size="sm">Log in</Button>
                </Link>
                <Link to="/signup?role=developer">
                  <Button variant="primary" size="sm">Apply as Developer</Button>
                </Link>
              </div>
            </Card>
          )}

          {/* Apply Form */}
          {user?.role === 'developer' && !myApp && ['open', 'in_review'].includes(job.status) && (
            <Card>
              <form onSubmit={handleApply} className="space-y-4">
                <h2 className="font-display text-xl font-bold">Submit Your Proposal</h2>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label={`Proposed Price (${job.currency})`}
                    type="number"
                    min="50"
                    value={proposedUsd}
                    onChange={(e) => setProposedUsd(e.target.value)}
                    required
                  />
                  <Input
                    label="Estimated Days"
                    type="number"
                    min="1"
                    value={estimatedDays}
                    onChange={(e) => setEstimatedDays(e.target.value)}
                    required
                  />
                </div>
                <Textarea
                  label="Cover Message & Approach"
                  required
                  value={coverMessage}
                  onChange={(e) => setCoverMessage(e.target.value)}
                  placeholder="Explain your relevant experience, architecture plan, and timeline..."
                />
                <Button type="submit">Submit Proposal</Button>
              </form>
            </Card>
          )}

          {myApp && !isHired && (
            <Card>
              <div className="text-sm font-bold">Your Proposal Status: {myApp.status}</div>
              <p className="text-xs text-[var(--text-secondary)] mt-1">{myApp.cover_message}</p>
            </Card>
          )}

          {/* Delivery Submission for Hired Developer */}
          {isHired && job.status === 'in_progress' && (
            <Card>
              <form onSubmit={handleDeliver} className="space-y-4">
                <h2 className="font-display text-xl font-bold">Submit Project Delivery</h2>
                {revisions.length > 0 && (
                  <div className="rounded-xl bg-[var(--semantic-warning-bg)] p-3 text-xs">
                    <strong>Latest Revision Request:</strong> {revisions[0].notes}
                  </div>
                )}
                <Input
                  label="Staging / Preview URL"
                  value={previewUrl}
                  onChange={(e) => setPreviewUrl(e.target.value)}
                  placeholder="https://staging.example.com"
                />
                <Input
                  label="Repository URL"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  placeholder="https://github.com/..."
                />
                <Textarea
                  label="Delivery Notes & Handover Instructions"
                  required
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                />
                <div>
                  <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-[var(--border-strong)] cursor-pointer text-xs">
                    <Upload className="w-4 h-4" />
                    Attach Deliverable Archive
                    <input type="file" className="hidden" onChange={handleFileUpload} />
                  </label>
                </div>
                <Button type="submit">Submit for Client Approval</Button>
              </form>
            </Card>
          )}

          {isHired && ['in_progress', 'awaiting_approval'].includes(job.status) && (
            <Card>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiRequest(`/api/jobs/${id}/dispute`, {
                    method: 'POST',
                    body: JSON.stringify({ reason: disputeReason }),
                  });
                  pushToast('Dispute opened', 'Admin will review project chat and deliverables.');
                  load();
                }}
                className="space-y-3"
              >
                <div className="text-sm font-bold text-[var(--semantic-error)] flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" /> Need Arbitration?
                </div>
                <Textarea
                  rows={2}
                  required
                  value={disputeReason}
                  onChange={(e) => setDisputeReason(e.target.value)}
                  placeholder="Explain the issue to freeze escrow for admin review..."
                />
                <Button type="submit" variant="danger" size="sm">
                  Raise Dispute
                </Button>
              </form>
            </Card>
          )}
        </div>

        <div className="space-y-4">
          <h2 className="font-display text-xl font-bold">Timeline</h2>
          <Card className="space-y-3">
            {events.map((ev) => (
              <div key={ev.id} className="pb-2 last:pb-0 border-b last:border-b-0 border-[var(--border-subtle)] text-xs">
                <div className="font-semibold">{ev.summary}</div>
                <div className="text-[10px] font-mono text-[var(--text-muted)]">
                  {formatDateTime(ev.created_at, user?.timezone)}
                </div>
              </div>
            ))}
          </Card>
        </div>
      </div>
    </div>
  );
}

export function DeveloperPaymentsPage() {
  const { user, currency, currencies } = useApp();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/api/payments/developer/summary')
      .then(setSummary)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <SkeletonCard lines={4} />;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold">Earnings & Payouts</h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Earned', val: summary?.earnedCents || 0 },
          { label: 'In Escrow', val: summary?.inEscrowCents || 0 },
          { label: 'Available', val: summary?.availableCents || 0 },
          { label: 'Withdrawn', val: summary?.withdrawnCents || 0 },
        ].map((item) => (
          <Card key={item.label}>
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {item.label}
            </div>
            <div className="font-mono text-2xl font-bold mt-2">
              {formatMoney(item.val, 'USD', currency, currencies)}
            </div>
          </Card>
        ))}
      </div>

      <Card className="space-y-4">
        <h2 className="font-display text-xl font-bold">Payout History & Statements</h2>
        {!summary?.payouts?.length ? (
          <p className="text-xs text-[var(--text-muted)]">No payouts yet.</p>
        ) : (
          summary.payouts.map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3 border-b last:border-b-0 border-[var(--border-subtle)]"
            >
              <div>
                <div className="text-sm font-bold">{p.job_title || 'Project Payout'}</div>
                <div className="text-xs font-mono text-[var(--text-muted)]">
                  {p.statement_number} • {formatDateTime(p.created_at, user?.timezone)}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Badge tone="success">{p.status}</Badge>
                <span className="font-mono text-sm font-bold">
                  {formatMoney(p.amount_cents, p.currency, currency, currencies)}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const blob = new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' });
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(blob);
                    a.download = `${p.statement_number}.json`;
                    a.click();
                  }}
                >
                  <Download className="w-3.5 h-3.5" />
                  Statement
                </Button>
              </div>
            </div>
          ))
        )}
      </Card>
    </div>
  );
}
