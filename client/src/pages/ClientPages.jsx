import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Plus,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  MessageSquare,
  Star,
  AlertTriangle,
  ExternalLink,
  Trash2,
  FileUp,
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
  Avatar,
} from '../components/UI.jsx';
import { apiRequest, uploadFile } from '../lib/api.js';
import { useApp } from '../context/AppContext.jsx';
import { formatMoney, formatDateTime, PROJECT_TYPE_LABELS } from '../lib/format.js';

export function ClientDashboard() {
  const { user, currency, currencies, pushToast } = useApp();
  const [jobs, setJobs] = useState([]);
  const [payments, setPayments] = useState([]);
  const [convos, setConvos] = useState([]);
  const [recentApplicants, setRecentApplicants] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    Promise.all([
      apiRequest('/api/jobs?mine=true'),
      apiRequest('/api/payments/client/history'),
      apiRequest('/api/chat/conversations'),
      apiRequest('/api/jobs/client/recent-applicants'),
    ])
      .then(([j, p, c, a]) => {
        setJobs(j.jobs || []);
        setPayments(p.payments || []);
        setConvos(c.conversations || []);
        setRecentApplicants(a.applicants || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const firstName = (user?.profile?.full_name || user?.email || 'Client').split(' ')[0];
  const activeBuilds = jobs.filter((j) =>
    ['in_review', 'in_progress', 'awaiting_approval'].includes(j.status)
  );
  const pendingApprovals = jobs.filter((j) => j.status === 'awaiting_approval');
  const totalSpentCents = payments.reduce((sum, p) => sum + Number(p.total_cents || 0), 0);
  const activeEscrowCents = activeBuilds.reduce((sum, j) => sum + Number(j.budget_max_cents || 0), 0);
  const pendingApplicants = recentApplicants.filter((a) => ['pending', 'shortlisted'].includes(a.status));
  const unreadMessages = convos.reduce((sum, c) => sum + Number(c.unread_count || 0), 0);

  return (
    <div className="space-y-8">
      {/* Header matching Client Home reference */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">
            Welcome back, {firstName}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            {user?.profile?.company_name || 'Client Workspace'} · {pendingApprovals.length} milestone
            {pendingApprovals.length === 1 ? '' : 's'} ready for your approval · {pendingApplicants.length} new proposals received.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <Link to="/developers">
            <Button variant="outline">Find Developers</Button>
          </Link>
          <Link to="/client/post-job">
            <Button variant="primary">
              <Plus className="w-4 h-4" />
              Post a Project
            </Button>
          </Link>
        </div>
      </div>

      {/* 4 Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card padding="p-5">
          <div className="text-xs font-medium text-[var(--text-secondary)]">Active Projects</div>
          <div className="font-display text-2xl font-bold mt-1.5">{activeBuilds.length} builds</div>
          <div className="text-xs text-[var(--semantic-success)] font-medium mt-1">On schedule</div>
        </Card>
        <Card padding="p-5">
          <div className="text-xs font-medium text-[var(--text-secondary)]">Escrow Funded</div>
          <div className="font-mono text-2xl font-bold mt-1.5">
            {formatMoney(activeEscrowCents, 'USD', currency, currencies)}
          </div>
          <div className="text-xs text-[var(--text-muted)] mt-1">
            Protected across {activeBuilds.length} active build{activeBuilds.length === 1 ? '' : 's'}
          </div>
        </Card>
        <Card padding="p-5">
          <div className="text-xs font-medium text-[var(--text-secondary)]">New Proposals</div>
          <div className="font-display text-2xl font-bold mt-1.5">{recentApplicants.length} received</div>
          <div className="text-xs text-[var(--accent-text)] font-medium mt-1">
            {pendingApplicants.length} awaiting review
          </div>
        </Card>
        <Card padding="p-5">
          <div className="text-xs font-medium text-[var(--text-secondary)]">Hired Engineers</div>
          <div className="font-display text-2xl font-bold mt-1.5">
            {jobs.filter((j) => j.hired_developer_id).length} active
          </div>
          <div className="text-xs text-[var(--text-muted)] mt-1">International timezones</div>
        </Card>
      </div>

      {/* 12-Col Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 Cols: Active Projects & Milestones + Proposals to Review */}
        <div className="lg:col-span-8 space-y-8">
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Active Projects & Milestones</h2>
              <Link to="/client/jobs" className="text-xs font-mono text-[var(--text-muted)] hover:text-[var(--accent-text)]">
                {activeBuilds.length} ongoing →
              </Link>
            </div>

            {loading ? (
              <SkeletonCard lines={4} />
            ) : activeBuilds.length === 0 ? (
              <EmptyState
                title="No active builds"
                description="Post a project or hire a developer from your open proposals."
                action={
                  <Link to="/client/post-job">
                    <Button size="sm">Post a Project</Button>
                  </Link>
                }
              />
            ) : (
              activeBuilds.map((job) => {
                const isReady = job.status === 'awaiting_approval';
                const progressPct = isReady ? 85 : job.status === 'in_progress' ? 50 : 25;
                return (
                  <Card key={job.id} padding="p-5" className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Badge tone={isReady ? 'warning' : 'success'}>
                            {isReady ? 'Action Required' : 'In Progress'}
                          </Badge>
                          <span className="text-xs font-mono text-[var(--text-muted)]">
                            {PROJECT_TYPE_LABELS[job.project_type] || job.project_type}
                          </span>
                        </div>
                        <Link to={`/client/jobs/${job.id}`} className="block font-display text-base font-bold hover:text-[var(--accent-text)]">
                          {job.title}
                        </Link>
                        <div className="text-xs text-[var(--text-muted)]">
                          Due {formatDateTime(job.deadline, user?.timezone, false)}
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="font-mono text-sm font-bold">
                          {formatMoney(job.budget_max_cents, job.currency, currency, currencies)}
                        </div>
                        <div className="text-xs font-medium text-[var(--semantic-success)]">
                          {isReady ? 'Ready to Release' : 'Escrow Funded'}
                        </div>
                      </div>
                    </div>

                    {/* Progress bar */}
                    <div className="h-1.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--accent)] transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <Link
                        to={`/client/jobs/${job.id}`}
                        className="text-xs font-semibold text-[var(--accent-text)] hover:underline"
                      >
                        Inspect Project & Timeline →
                      </Link>
                      <div className="flex gap-2">
                        {isReady ? (
                          <>
                            <Link to={`/client/jobs/${job.id}/approve`}>
                              <Button size="sm" variant="outline">Request Revision</Button>
                            </Link>
                            <Link to={`/client/jobs/${job.id}/approve`}>
                              <Button size="sm" variant="primary">
                                Approve & Pay {formatMoney(job.budget_max_cents, job.currency, currency, currencies)}
                              </Button>
                            </Link>
                          </>
                        ) : (
                          <Link to={`/client/jobs/${job.id}`}>
                            <Button size="sm" variant="outline">Open Workspace</Button>
                          </Link>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })
            )}
          </section>

          {/* Proposals to Review */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Proposals to Review</h2>
              <Link to="/client/jobs" className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                All posted jobs →
              </Link>
            </div>
            {recentApplicants.length === 0 ? (
              <Card><p className="text-xs text-[var(--text-muted)]">No proposals received yet.</p></Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {recentApplicants.slice(0, 4).map((app) => (
                  <Card key={app.id} padding="p-5" className="flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={app.developer_name} src={app.avatar_url} size="sm" />
                          <div>
                            <div className="text-sm font-bold">{app.developer_name}</div>
                            <div className="text-[11px] text-[var(--text-muted)]">
                              {app.headline} · {Number(app.avg_rating || 0).toFixed(1)} ★
                            </div>
                          </div>
                        </div>
                        <span className="font-mono text-xs font-bold">
                          {formatMoney(app.proposed_price_cents, app.currency, currency, currencies)}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] line-clamp-2 italic">
                        "{app.cover_message}"
                      </p>
                      <div className="text-[11px] text-[var(--text-muted)] truncate">
                        For: {app.job_title}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Link to={`/developers/${app.developer_id}`} className="flex-1">
                        <Button size="sm" variant="outline" className="w-full">View Profile</Button>
                      </Link>
                      <Link to={`/client/jobs/${app.job_id}`} className="flex-1">
                        <Button size="sm" variant="primary" className="w-full">
                          Review Bid
                        </Button>
                      </Link>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right 4 Cols: Developer Messages + Escrow & Billing */}
        <div className="lg:col-span-4 space-y-6">
          <Card padding="p-5" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold">Developer Messages</h2>
              <Badge tone="accent">{unreadMessages} unread</Badge>
            </div>
            <div className="space-y-3">
              {convos.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">No active conversations yet.</p>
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
                        {c.developer_name}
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
            <h2 className="font-display text-base font-bold">Escrow & Billing</h2>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold">
                  {user?.profile?.default_payment_method_brand || 'Visa'} ••••{' '}
                  {user?.profile?.default_payment_method_last4 || '4242'}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">Stripe Escrow Settlement</div>
              </div>
              <Badge tone="success">Verified</Badge>
            </div>
            <div className="space-y-2 text-xs pt-1">
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Total Spent (YTD)</span>
                <span className="font-mono font-bold">
                  {formatMoney(totalSpentCents, 'USD', currency, currencies)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Pending Escrow</span>
                <span className="font-mono font-bold">
                  {formatMoney(activeEscrowCents, 'USD', currency, currencies)}
                </span>
              </div>
            </div>
            <Link to="/client/profile" className="block">
              <Button variant="outline" size="sm" className="w-full">
                Manage Payment Methods
              </Button>
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}

export function ClientProfilePage() {
  const { user, refreshMe, pushToast, logout } = useApp();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState(user?.profile?.full_name || '');
  const [companyName, setCompanyName] = useState(user?.profile?.company_name || '');
  const [country, setCountry] = useState(user?.profile?.country || 'US');
  const [avatarUrl, setAvatarUrl] = useState(user?.profile?.avatar_url || '');
  const [bio, setBio] = useState(user?.profile?.bio || '');
  const [timezone, setTimezone] = useState(user?.timezone || 'UTC');
  const [payments, setPayments] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiRequest('/api/payments/client/history')
      .then((d) => setPayments(d.payments || []))
      .catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/account/client-profile', {
        method: 'PUT',
        body: JSON.stringify({ fullName, companyName, country, avatarUrl, bio }),
      });
      await apiRequest('/api/account/preferences', {
        method: 'PUT',
        body: JSON.stringify({ timezone }),
      });
      await refreshMe();
      pushToast('Profile saved', 'Your client profile and timezone were updated.');
    } finally {
      setSaving(false);
    }
  };

  const handleGdprExport = async () => {
    const data = await apiRequest('/api/account/export');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'websmith-gdpr-export.json';
    a.click();
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm('Are you sure you want to permanently delete & anonymize your account?')) return;
    await apiRequest('/api/account', { method: 'DELETE' });
    await logout();
    navigate('/');
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <h1 className="font-display text-3xl font-bold">Client Profile & Billing</h1>
      <Card>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            <Input label="Company / Studio" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
            <Input label="Country Code" value={country} onChange={(e) => setCountry(e.target.value)} required />
            <Input label="Timezone" value={timezone} onChange={(e) => setTimezone(e.target.value)} required />
          </div>
          <Input label="Avatar URL" value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} placeholder="https://..." />
          <Textarea label="About Your Company" value={bio} onChange={(e) => setBio(e.target.value)} />
          <div className="flex items-center justify-between pt-2">
            <div className="text-xs text-[var(--text-muted)]">
              Saved Card: {user?.profile?.default_payment_method_brand || 'Visa'} ••••{' '}
              {user?.profile?.default_payment_method_last4 || '4242'}
            </div>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Profile'}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-display text-xl font-bold">Escrow Receipts</h2>
        {payments.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No escrow payments yet.</p>
        ) : (
          payments.map((p) => (
            <div key={p.id} className="flex items-center justify-between py-2 border-b last:border-b-0 border-[var(--border-subtle)] text-xs">
              <div>
                <div className="font-bold">{p.job_title}</div>
                <div className="font-mono text-[var(--text-muted)]">
                  {p.receipt_number} • {formatDateTime(p.created_at, user?.timezone)}
                </div>
              </div>
              <div className="font-mono font-bold">{formatMoney(p.total_cents, p.currency, p.currency)}</div>
            </div>
          ))
        )}
      </Card>

      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-sm font-bold">Privacy & GDPR Controls</div>
          <div className="text-xs text-[var(--text-muted)]">Export your personal data or delete your account.</div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleGdprExport}>
            <Download className="w-3.5 h-3.5" />
            Export Data
          </Button>
          <Button variant="danger" size="sm" onClick={handleDeleteAccount}>
            <Trash2 className="w-3.5 h-3.5" />
            Delete Account
          </Button>
        </div>
      </Card>
    </div>
  );
}

export function PostJobPage() {
  const navigate = useNavigate();
  const { pushToast } = useApp();
  const [categories, setCategories] = useState([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [projectType, setProjectType] = useState('web_app');
  const [categoryId, setCategoryId] = useState('');
  const [budgetType, setBudgetType] = useState('fixed');
  const [budgetMinUsd, setBudgetMinUsd] = useState('2500');
  const [budgetMaxUsd, setBudgetMaxUsd] = useState('2500');
  const [currency, setCurrency] = useState('USD');
  const [deadline, setDeadline] = useState(
    new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10)
  );
  const [skillsText, setSkillsText] = useState('React, TypeScript, Tailwind CSS');
  const [referenceLink, setReferenceLink] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/api/marketplace/categories').then((d) => {
      setCategories(d.categories || []);
      if (d.categories?.[0]) setCategoryId(d.categories[0].id);
    });
  }, []);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await uploadFile(file);
      setAttachments((prev) => [...prev, { name: file.name, url: res.url }]);
    } catch (err) {
      pushToast('Upload failed', err.message, 'error');
    }
  };

  const addMilestone = () => {
    setMilestones((prev) => [...prev, { title: '', description: '', amountUsd: '1000' }]);
  };

  const submitJob = async (status) => {
    setError('');
    if (title.trim().length < 3) {
      setError('Please enter a project title (at least 3 characters).');
      return;
    }
    if (description.trim().length < 10) {
      setError('Please enter a project description (at least 10 characters).');
      return;
    }
    const minCents = Math.round(Number(budgetMinUsd || 0) * 100);
    if (!Number.isFinite(minCents) || minCents < 1000) {
      setError('Budget must be at least 10.');
      return;
    }
    setSubmitting(true);
    try {
      const maxCents =
        budgetType === 'fixed' ? minCents : Math.round(Number(budgetMaxUsd || budgetMinUsd) * 100);
      const parsedDeadline = deadline ? new Date(deadline) : new Date(Date.now() + 21 * 86400000);

      const res = await apiRequest('/api/jobs', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          projectType,
          categoryId: categoryId || null,
          budgetType,
          budgetMinCents: minCents,
          budgetMaxCents: Math.max(minCents, maxCents),
          currency,
          deadline: parsedDeadline.toISOString(),
          referenceLinks: referenceLink ? [referenceLink] : [],
          attachments,
          skills: skillsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          status,
          milestones: milestones
            .filter((m) => m.title.trim())
            .map((m) => ({
              title: m.title,
              description: m.description,
              amountCents: Math.round(Number(m.amountUsd || 500) * 100),
            })),
        }),
      });
      pushToast(status === 'open' ? 'Project Published' : 'Draft Saved', title);
      navigate(`/client/jobs/${res.job.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Post a Website Project</h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          Describe your scope, stack, and budget. Vetted developers will submit proposals.
        </p>
      </div>

      <Card className="space-y-5">
        {error && (
          <div className="rounded-xl bg-[var(--semantic-error-bg)] text-[var(--semantic-error)] p-3 text-xs">
            {error}
          </div>
        )}
        <Input
          label="Project Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g., Headless Shopify Storefront & Editorial Blog"
          required
        />
        <Textarea
          label="Detailed Scope & Deliverables"
          rows={5}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe pages, integrations, design expectations, and performance targets..."
          required
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Select label="Project Type" value={projectType} onChange={(e) => setProjectType(e.target.value)}>
            {Object.entries(PROJECT_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </Select>
          <Select label="Category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
          <Select label="Budget Type" value={budgetType} onChange={(e) => setBudgetType(e.target.value)}>
            <option value="fixed">Fixed Price</option>
            <option value="range">Budget Range</option>
          </Select>
          <Select label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
            <option value="USD">USD ($)</option>
            <option value="EUR">EUR (€)</option>
            <option value="GBP">GBP (£)</option>
          </Select>
          <Input
            label={budgetType === 'fixed' ? 'Fixed Budget' : 'Min Budget'}
            type="number"
            min="50"
            value={budgetMinUsd}
            onChange={(e) => setBudgetMinUsd(e.target.value)}
          />
          {budgetType === 'range' ? (
            <Input
              label="Max Budget"
              type="number"
              min="50"
              value={budgetMaxUsd}
              onChange={(e) => setBudgetMaxUsd(e.target.value)}
            />
          ) : (
            <Input
              label="Target Deadline"
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          )}
        </div>
        {budgetType === 'range' && (
          <Input
            label="Target Deadline"
            type="date"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
          />
        )}
        <Input
          label="Required Skills / Tech Stack (comma-separated)"
          value={skillsText}
          onChange={(e) => setSkillsText(e.target.value)}
        />
        <Input
          label="Reference / Inspiration URL"
          value={referenceLink}
          onChange={(e) => setReferenceLink(e.target.value)}
          placeholder="https://..."
        />

        <div className="space-y-2">
          <span className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Brief Attachments (PDF, PNG, ZIP)
          </span>
          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-dashed border-[var(--border-strong)] hover:border-[var(--accent)] cursor-pointer text-xs font-medium">
            <FileUp className="w-4 h-4" />
            Upload Reference File
            <input type="file" className="hidden" onChange={handleFileUpload} />
          </label>
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {attachments.map((a, i) => (
                <Badge key={i} tone="accent">{a.name}</Badge>
              ))}
            </div>
          )}
        </div>

        {/* Optional Milestones */}
        <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Optional Milestones
            </span>
            <Button type="button" variant="outline" size="sm" onClick={addMilestone}>
              + Add Milestone
            </Button>
          </div>
          {milestones.map((m, i) => (
            <div key={i} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <Input
                placeholder="Milestone title"
                value={m.title}
                onChange={(e) => {
                  const copy = [...milestones];
                  copy[i].title = e.target.value;
                  setMilestones(copy);
                }}
              />
              <Input
                placeholder="Description"
                value={m.description}
                onChange={(e) => {
                  const copy = [...milestones];
                  copy[i].description = e.target.value;
                  setMilestones(copy);
                }}
              />
              <Input
                type="number"
                placeholder="Amount"
                value={m.amountUsd}
                onChange={(e) => {
                  const copy = [...milestones];
                  copy[i].amountUsd = e.target.value;
                  setMilestones(copy);
                }}
              />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap justify-end gap-3 pt-4 border-t border-[var(--border-subtle)]">
          <Button variant="outline" disabled={submitting} onClick={() => submitJob('draft')}>
            Save as Draft
          </Button>
          <Button variant="primary" disabled={submitting} onClick={() => submitJob('open')}>
            {submitting ? 'Publishing...' : 'Publish Project'}
          </Button>
        </div>
      </Card>
    </div>
  );
}

export function ClientJobsPage() {
  const { user, currency, currencies } = useApp();
  const [jobs, setJobs] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const statuses = [
    '',
    'draft',
    'open',
    'in_review',
    'in_progress',
    'awaiting_approval',
    'completed',
    'disputed',
    'cancelled',
  ];

  useEffect(() => {
    setLoading(true);
    const qs = statusFilter ? `?mine=true&status=${statusFilter}` : '?mine=true';
    apiRequest(`/api/jobs${qs}`)
      .then((d) => setJobs(d.jobs || []))
      .finally(() => setLoading(false));
  }, [statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold">My Posted Projects</h1>
        <Link to="/client/post-job">
          <Button>
            <Plus className="w-4 h-4" />
            New Project
          </Button>
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {statuses.map((s) => (
          <button
            key={s || 'all'}
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
              statusFilter === s
                ? 'bg-[var(--accent)] text-[#1C1C1E] border-[var(--accent)]'
                : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            {s ? s.replace('_', ' ') : 'All'}
          </button>
        ))}
      </div>

      {loading ? (
        <SkeletonCard />
      ) : jobs.length === 0 ? (
        <EmptyState
          title="No projects in this status"
          description="Try another filter or post a new website project."
        />
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => (
            <Link key={job.id} to={`/client/jobs/${job.id}`} className="block">
              <Card className="hover:border-[var(--accent)] transition-colors">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <StatusPill status={job.status} />
                      <h3 className="font-display text-lg font-bold">{job.title}</h3>
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">
                      {job.applicant_count || 0} applicants • Due{' '}
                      {formatDateTime(job.deadline, user?.timezone, false)}
                    </div>
                  </div>
                  <div className="font-mono text-sm font-bold text-[var(--accent-text)]">
                    {formatMoney(job.budget_max_cents, job.currency, currency, currencies)}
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

export function ClientJobDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, currency, currencies, pushToast } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest(`/api/jobs/${id}`);
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const handleAppAction = async (appId, action) => {
    const res = await apiRequest(`/api/jobs/${id}/applications/${appId}`, {
      method: 'PATCH',
      body: JSON.stringify({ action }),
    });
    if (action === 'accept') {
      pushToast('Developer hired!', 'Proceed to checkout to fund escrow.');
      navigate(`/client/jobs/${id}/checkout`);
    } else {
      pushToast('Updated', `Application ${action}ed`);
      load();
    }
  };

  const handlePublishDraft = async () => {
    await apiRequest(`/api/jobs/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'open' }),
    });
    pushToast('Project published', 'Now live to vetted developers.');
    load();
  };

  if (loading) return <SkeletonCard lines={5} />;
  if (!data?.job) return <EmptyState title="Project not found" description="It may have been removed." />;

  const { job, applications, milestones, contract, events, conversationId } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <StatusPill status={job.status} />
            <Badge>{PROJECT_TYPE_LABELS[job.project_type] || job.project_type}</Badge>
          </div>
          <h1 className="font-display text-3xl font-bold">{job.title}</h1>
          <div className="text-xs text-[var(--text-muted)]">
            Budget:{' '}
            <span className="font-mono font-bold text-[var(--text-primary)]">
              {formatMoney(job.budget_min_cents, job.currency, currency, currencies)}
            </span>{' '}
            • Deadline {formatDateTime(job.deadline, user?.timezone, false)}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {job.status === 'draft' && (
            <Button onClick={handlePublishDraft}>Publish Project</Button>
          )}
          {contract?.status === 'pending_funding' && (
            <Link to={`/client/jobs/${job.id}/checkout`}>
              <Button>Fund Escrow to Start</Button>
            </Link>
          )}
          {job.status === 'awaiting_approval' && (
            <Link to={`/client/jobs/${job.id}/approve`}>
              <Button>Review & Approve Work</Button>
            </Link>
          )}
          {conversationId && (
            <Link to={`/messages/${conversationId}`}>
              <Button variant="outline">
                <MessageSquare className="w-4 h-4" />
                Open Chat
              </Button>
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="space-y-3">
            <h2 className="font-display text-xl font-bold">Project Brief</h2>
            <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed">
              {job.description}
            </p>
            <div className="flex flex-wrap gap-1.5 pt-2">
              {(job.skills || []).map((s) => (
                <Badge key={s}>{s}</Badge>
              ))}
            </div>
          </Card>

          {milestones.length > 0 && (
            <Card className="space-y-3">
              <h2 className="font-display text-xl font-bold">Milestones</h2>
              {milestones.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between p-3 rounded-xl border border-[var(--border-subtle)]"
                >
                  <div>
                    <div className="text-sm font-bold">{m.title}</div>
                    <div className="text-xs text-[var(--text-muted)]">{m.description}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge>{m.status}</Badge>
                    <span className="font-mono text-sm font-bold">
                      {formatMoney(m.amount_cents, job.currency, currency, currencies)}
                    </span>
                    {m.status === 'submitted' && (
                      <Button
                        size="sm"
                        onClick={async () => {
                          await apiRequest(`/api/payments/milestones/${m.id}/release`, {
                            method: 'POST',
                          });
                          pushToast('Milestone released', m.title);
                          load();
                        }}
                      >
                        Release
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </Card>
          )}

          {/* Applicants */}
          <div className="space-y-3">
            <h2 className="font-display text-xl font-bold">
              Proposals ({applications.length})
            </h2>
            {applications.length === 0 ? (
              <EmptyState
                title="No proposals yet"
                description="Approved developers can browse your brief and apply shortly."
              />
            ) : (
              applications.map((app) => (
                <Card key={app.id} className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={app.developer_name} src={app.avatar_url} />
                      <div>
                        <div className="font-display text-base font-bold">{app.developer_name}</div>
                        <div className="text-xs text-[var(--text-muted)]">
                          {app.headline} • ★ {Number(app.avg_rating || 0).toFixed(1)} ({app.total_reviews || 0}) •{' '}
                          {app.country}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-base font-bold text-[var(--accent-text)]">
                        {formatMoney(app.proposed_price_cents, app.currency, currency, currencies)}
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">{app.estimated_days} days</div>
                    </div>
                  </div>
                  <p className="text-sm text-[var(--text-secondary)]">{app.cover_message}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                    <Badge tone={app.status === 'accepted' ? 'success' : 'neutral'}>{app.status}</Badge>
                    {['pending', 'shortlisted'].includes(app.status) && !job.hired_developer_id && (
                      <div className="flex gap-2">
                        {app.status === 'pending' && (
                          <Button size="sm" variant="outline" onClick={() => handleAppAction(app.id, 'shortlist')}>
                            Shortlist & Chat
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => handleAppAction(app.id, 'reject')}>
                          Decline
                        </Button>
                        <Button size="sm" variant="primary" onClick={() => handleAppAction(app.id, 'accept')}>
                          Hire & Fund Escrow
                        </Button>
                      </div>
                    )}
                  </div>
                </Card>
              ))
            )}
          </div>
        </div>

        {/* Activity Timeline */}
        <div className="space-y-4">
          <h2 className="font-display text-xl font-bold">Activity Timeline</h2>
          <Card className="space-y-3">
            {events.map((ev) => (
              <div key={ev.id} className="pb-3 last:pb-0 border-b last:border-b-0 border-[var(--border-subtle)]">
                <div className="text-xs font-semibold">{ev.summary}</div>
                <div className="text-[10px] font-mono text-[var(--text-muted)] mt-0.5">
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

export function CheckoutPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { pushToast } = useApp();
  const [quote, setQuote] = useState(null);
  const [couponCode, setCouponCode] = useState('');
  const [cardNumber, setCardNumber] = useState('4242 •••• •••• 4242');
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);

  const loadQuote = async (code = '') => {
    setError('');
    try {
      const q = await apiRequest('/api/payments/quote', {
        method: 'POST',
        body: JSON.stringify({ jobId: id, couponCode: code }),
      });
      setQuote(q);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQuote();
  }, [id]);

  const handlePay = async (e) => {
    e.preventDefault();
    setPaying(true);
    setError('');
    try {
      const res = await apiRequest('/api/payments/fund-escrow', {
        method: 'POST',
        body: JSON.stringify({
          jobId: id,
          couponCode,
          cardLast4: cardNumber.slice(-4) || '4242',
          cardBrand: 'Visa',
        }),
      });
      setReceipt(res.payment);
      pushToast('Escrow Funded', `Receipt ${res.payment.receipt_number} issued.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setPaying(false);
    }
  };

  if (loading) return <SkeletonCard lines={4} />;

  if (receipt) {
    return (
      <div className="max-w-lg mx-auto py-8">
        <Card className="space-y-4 text-center">
          <CheckCircle2 className="w-12 h-12 mx-auto text-[var(--semantic-success)]" />
          <h1 className="font-display text-2xl font-bold">Escrow Funded!</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Funds are securely held in platform escrow until you approve the final deliverables.
          </p>
          <div className="rounded-xl bg-[var(--bg-subtle)] p-4 text-left font-mono text-xs space-y-1">
            <div>Receipt: {receipt.receipt_number}</div>
            <div>Total Charged: {formatMoney(receipt.total_cents, receipt.currency, receipt.currency)}</div>
            <div>Status: {receipt.status}</div>
          </div>
          <div className="flex gap-2 justify-center pt-2">
            <Button
              variant="outline"
              onClick={() => {
                const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: 'application/json' });
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = `${receipt.receipt_number}.json`;
                a.click();
              }}
            >
              <Download className="w-4 h-4" />
              Download Receipt
            </Button>
            <Button onClick={() => navigate(`/client/jobs/${id}`)}>Return to Project</Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <h1 className="font-display text-3xl font-bold">Fund Project Escrow</h1>
      <Card className="space-y-5">
        {error && (
          <div className="rounded-xl bg-[var(--semantic-error-bg)] text-[var(--semantic-error)] p-3 text-xs">
            {error}
          </div>
        )}
        <div className="flex gap-2 items-end">
          <div className="flex-1">
            <Input
              label="Coupon Code (try FORGE15)"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value)}
              placeholder="FORGE15"
            />
          </div>
          <Button type="button" variant="outline" onClick={() => loadQuote(couponCode)}>
            Apply
          </Button>
        </div>

        {quote && (
          <div className="rounded-xl bg-[var(--bg-subtle)] p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span>Agreed Project Escrow</span>
              <span className="font-mono">{formatMoney(quote.baseAmountCents, quote.currency, quote.currency)}</span>
            </div>
            {quote.discountCents > 0 && (
              <div className="flex justify-between text-[var(--semantic-success)]">
                <span>Coupon Discount ({quote.couponCode})</span>
                <span className="font-mono">-{formatMoney(quote.discountCents, quote.currency, quote.currency)}</span>
              </div>
            )}
            <div className="flex justify-between text-xs text-[var(--text-muted)]">
              <span>Platform Escrow Fee (included in dev payout split: {quote.platformFeeBps / 100}%)</span>
              <span className="font-mono">{formatMoney(quote.platformFeeCents, quote.currency, quote.currency)}</span>
            </div>
            <div className="flex justify-between font-bold text-base pt-2 border-t border-[var(--border-subtle)]">
              <span>Total Due Today</span>
              <span className="font-mono text-[var(--accent-text)]">
                {formatMoney(quote.totalCents, quote.currency, quote.currency)}
              </span>
            </div>
          </div>
        )}

        <form onSubmit={handlePay} className="space-y-4">
          <Input
            label="Card Number (Stripe Escrow)"
            value={cardNumber}
            onChange={(e) => setCardNumber(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Expiry" defaultValue="12/28" required />
            <Input label="CVC" defaultValue="424" required />
          </div>
          <Button type="submit" className="w-full" disabled={paying}>
            <CreditCard className="w-4 h-4" />
            {paying ? 'Authorizing Escrow...' : 'Fund Escrow Now'}
          </Button>
        </form>
      </Card>
    </div>
  );
}

export function JobApprovalPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, pushToast } = useApp();
  const [data, setData] = useState(null);
  const [revisionNotes, setRevisionNotes] = useState('');
  const [disputeReason, setDisputeReason] = useState('');
  const [score, setScore] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const res = await apiRequest(`/api/jobs/${id}`);
    setData(res);
  };

  useEffect(() => {
    load();
  }, [id]);

  if (!data?.job) return <SkeletonCard lines={4} />;
  const { job, deliverables, revisions } = data;
  const latest = deliverables[0];

  const handleApprove = async () => {
    setBusy(true);
    try {
      await apiRequest(`/api/jobs/${id}/approve`, { method: 'POST' });
      pushToast('Approved & Paid!', 'Escrow released to developer.');
      load();
    } finally {
      setBusy(false);
    }
  };

  const handleRevision = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest(`/api/jobs/${id}/request-revision`, {
        method: 'POST',
        body: JSON.stringify({ notes: revisionNotes, deliverableId: latest?.id }),
      });
      pushToast('Revision requested', 'Developer has been notified.');
      navigate(`/client/jobs/${id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDispute = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest(`/api/jobs/${id}/dispute`, {
        method: 'POST',
        body: JSON.stringify({ reason: disputeReason }),
      });
      pushToast('Dispute opened', 'Escrow frozen pending admin ruling.');
      navigate(`/client/jobs/${id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleRate = async (e) => {
    e.preventDefault();
    await apiRequest(`/api/jobs/${id}/rate`, {
      method: 'POST',
      body: JSON.stringify({ score: Number(score), reviewText }),
    });
    pushToast('Review submitted', 'Thank you for rating the developer!');
    navigate(`/client/jobs/${id}`);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold">Review & Approval</h1>
        <StatusPill status={job.status} />
      </div>

      {latest ? (
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold">Latest Deliverable</h2>
            <span className="text-xs font-mono text-[var(--text-muted)]">
              Submitted {formatDateTime(latest.submitted_at, user?.timezone)}
            </span>
          </div>
          <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap">{latest.notes}</p>
          <div className="flex flex-wrap gap-3">
            {latest.preview_url && (
              <a
                href={latest.preview_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)] underline"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Staging Preview
              </a>
            )}
            {latest.repo_url && (
              <a
                href={latest.repo_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)] underline"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Repository
              </a>
            )}
          </div>

          {job.status === 'awaiting_approval' && (
            <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-wrap gap-3">
              <Button onClick={handleApprove} disabled={busy}>
                <CheckCircle2 className="w-4 h-4" />
                Approve & Release Escrow
              </Button>
            </div>
          )}
        </Card>
      ) : (
        <EmptyState title="No deliverables yet" description="Waiting for the developer to submit work." />
      )}

      {job.status === 'awaiting_approval' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <form onSubmit={handleRevision} className="space-y-3">
              <h3 className="font-display text-lg font-bold">
                Request Revision ({job.revisions_used}/{job.revision_limit} used)
              </h3>
              <Textarea
                required
                rows={3}
                value={revisionNotes}
                onChange={(e) => setRevisionNotes(e.target.value)}
                placeholder="Describe specific changes needed..."
              />
              <Button type="submit" variant="outline" disabled={busy || job.revisions_used >= job.revision_limit}>
                Send Revision Request
              </Button>
            </form>
          </Card>

          <Card>
            <form onSubmit={handleDispute} className="space-y-3">
              <h3 className="font-display text-lg font-bold flex items-center gap-2 text-[var(--semantic-error)]">
                <AlertTriangle className="w-4 h-4" />
                Open Dispute
              </h3>
              <Textarea
                required
                rows={3}
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
                placeholder="Explain why escrow should be frozen for admin arbitration..."
              />
              <Button type="submit" variant="danger" disabled={busy}>
                Freeze Escrow & Dispute
              </Button>
            </form>
          </Card>
        </div>
      )}

      {job.status === 'completed' && (
        <Card>
          <form onSubmit={handleRate} className="space-y-4">
            <h2 className="font-display text-xl font-bold">Rate & Review Developer</h2>
            <Select label="Rating (1–5 Stars)" value={score} onChange={(e) => setScore(e.target.value)}>
              <option value="5">5 Stars — Exceptional</option>
              <option value="4">4 Stars — Great</option>
              <option value="3">3 Stars — Solid</option>
              <option value="2">2 Stars — Below Expectations</option>
              <option value="1">1 Star — Poor</option>
            </Select>
            <Textarea
              required
              label="Written Review"
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="Share feedback on code quality, communication, and adherence to deadline..."
            />
            <Button type="submit">Submit Review</Button>
          </form>
        </Card>
      )}
    </div>
  );
}
