import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Users,
  Scale,
  Tag,
  Activity,
  Check,
  X,
  Eye,
  Trash2,
} from 'lucide-react';
import {
  Button,
  Card,
  Badge,
  Input,
  Textarea,
  Select,
  SkeletonCard,
  EmptyState,
} from '../components/UI.jsx';
import { apiRequest } from '../lib/api.js';
import { useApp } from '../context/AppContext.jsx';
import { formatMoney, formatDateTime } from '../lib/format.js';

export function AdminOverviewPage() {
  const { currency, currencies } = useApp();
  const [days, setDays] = useState(30);
  const [kpis, setKpis] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiRequest(`/api/admin/kpis?days=${days}`)
      .then(setKpis)
      .finally(() => setLoading(false));
  }, [days]);

  if (loading || !kpis) return <SkeletonCard lines={6} />;

  const maxChart = Math.max(1, ...(kpis.chartSeries || []).map((d) => Number(d.gmv_cents || 0)));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Admin Operations & KPIs</h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Platform GMV, commission revenue, marketplace health, and conversion metrics.
          </p>
        </div>
        <div className="flex gap-2">
          {[7, 30, 90].map((d) => (
            <Button
              key={d}
              size="sm"
              variant={days === d ? 'primary' : 'outline'}
              onClick={() => setDays(d)}
            >
              {d}d
            </Button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            GMV ({days}d)
          </div>
          <div className="font-mono text-2xl font-bold mt-2 text-[var(--accent-text)]">
            {formatMoney(kpis.gmvCents, 'USD', currency, currencies)}
          </div>
        </Card>
        <Card>
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Platform Revenue
          </div>
          <div className="font-mono text-2xl font-bold mt-2">
            {formatMoney(kpis.revenueCents, 'USD', currency, currencies)}
          </div>
        </Card>
        <Card>
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Active Users
          </div>
          <div className="font-display text-2xl font-bold mt-2">
            {kpis.activeClients} Clients • {kpis.activeDevelopers} Smiths
          </div>
          {kpis.pendingDevApprovals > 0 && (
            <div className="text-xs text-[var(--accent-text)] font-semibold mt-1">
              {kpis.pendingDevApprovals} developer(s) awaiting vetting
            </div>
          )}
        </Card>
        <Card>
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Completion / Dispute
          </div>
          <div className="font-mono text-2xl font-bold mt-2">
            {kpis.completionRate}% / {kpis.disputeRate}%
          </div>
          <div className="text-xs text-[var(--text-muted)] mt-1">
            Avg hire: {kpis.avgHoursToHire}h • Retention: {kpis.retentionRate}%
          </div>
        </Card>
      </div>

      {/* GMV Chart */}
      <Card className="space-y-4">
        <h2 className="font-display text-xl font-bold">Escrow Volume by Day</h2>
        {kpis.chartSeries?.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)] py-6">No transactions in this range.</p>
        ) : (
          <div className="flex items-end gap-2 h-48 pt-4 overflow-x-auto">
            {kpis.chartSeries.map((pt) => {
              const pct = Math.max(8, Math.round((Number(pt.gmv_cents) / maxChart) * 100));
              return (
                <div key={pt.day} className="flex-1 min-w-[36px] flex flex-col items-center gap-1.5">
                  <div
                    title={`${pt.day}: ${formatMoney(pt.gmv_cents, 'USD', currency, currencies)}`}
                    style={{ height: `${pct}%` }}
                    className="w-full max-w-[42px] rounded-t-lg bg-[var(--accent)] transition-all"
                  />
                  <span className="text-[10px] font-mono text-[var(--text-muted)]">
                    {pt.day.slice(5)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}

export function AdminUsersPage() {
  const { startImpersonation, pushToast } = useApp();
  const [users, setUsers] = useState([]);
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [approval, setApproval] = useState('');

  const load = async () => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (role) params.set('role', role);
    if (approval) params.set('approval', approval);
    const res = await apiRequest(`/api/admin/users?${params.toString()}`);
    setUsers(res.users || []);
  };

  useEffect(() => {
    load();
  }, [role, approval]);

  const handleDevApproval = async (userId, decision) => {
    await apiRequest(`/api/admin/users/${userId}/developer-approval`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    });
    pushToast('Developer updated', `Marked as ${decision}`);
    load();
  };

  const handleUserPatch = async (userId, patch) => {
    await apiRequest(`/api/admin/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    pushToast('User updated', 'Changes saved to audit log.');
    load();
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold">User Management & Vetting</h1>

      <Card padding="p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
          className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <Input label="Search Email / Name" value={q} onChange={(e) => setQ(e.target.value)} />
          <Select label="Role" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">All Roles</option>
            <option value="client">Client</option>
            <option value="developer">Developer</option>
            <option value="admin">Admin</option>
          </Select>
          <Select label="Dev Approval" value={approval} onChange={(e) => setApproval(e.target.value)}>
            <option value="">Any</option>
            <option value="pending">Pending Vetting</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </Select>
          <Button type="submit">Filter Users</Button>
        </form>
      </Card>

      <div className="space-y-3">
        {users.map((u) => (
          <Card key={u.id} padding="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm">{u.full_name}</span>
                  <Badge tone="accent">{u.role}</Badge>
                  <Badge tone={u.status === 'active' ? 'success' : 'error'}>{u.status}</Badge>
                  {u.role === 'developer' && (
                    <Badge tone={u.approval_status === 'approved' ? 'success' : 'warning'}>
                      dev: {u.approval_status}
                    </Badge>
                  )}
                </div>
                <div className="text-xs text-[var(--text-muted)] mt-0.5">
                  {u.email} • {u.country} • {u.timezone}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {u.role === 'developer' && u.approval_status === 'pending' && (
                  <>
                    <Button size="sm" onClick={() => handleDevApproval(u.id, 'approved')}>
                      Approve Smith
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleDevApproval(u.id, 'rejected')}>
                      Reject
                    </Button>
                  </>
                )}
                {u.role !== 'admin' && (
                  <Button size="sm" variant="outline" onClick={() => startImpersonation(u.id)}>
                    <Eye className="w-3.5 h-3.5" />
                    Support View
                  </Button>
                )}
                {u.role !== 'admin' ? (
                  <Button size="sm" variant="ghost" onClick={() => handleUserPatch(u.id, { role: 'admin' })}>
                    Promote Admin
                  </Button>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => handleUserPatch(u.id, { role: 'client' })}>
                    Demote
                  </Button>
                )}
                {u.status === 'active' ? (
                  <Button size="sm" variant="danger" onClick={() => handleUserPatch(u.id, { status: 'suspended' })}>
                    Suspend
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => handleUserPatch(u.id, { status: 'active' })}>
                    Reactivate
                  </Button>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function AdminDisputesPage() {
  const { currency, currencies, pushToast } = useApp();
  const [disputes, setDisputes] = useState([]);
  const [selectedConvo, setSelectedConvo] = useState([]);
  const [rulingReason, setRulingReason] = useState('');
  const [ruling, setRuling] = useState('split');

  const load = async () => {
    const res = await apiRequest('/api/admin/disputes');
    setDisputes(res.disputes || []);
  };

  useEffect(() => {
    load();
  }, []);

  const inspectChat = async (conversationId) => {
    if (!conversationId) return;
    const res = await apiRequest(`/api/chat/conversations/${conversationId}/messages`);
    setSelectedConvo(res.messages || []);
  };

  const resolve = async (id) => {
    await apiRequest(`/api/admin/disputes/${id}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ ruling, rulingReason }),
    });
    pushToast('Dispute resolved', `Escrow ruling (${ruling}) executed.`);
    setRulingReason('');
    load();
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold">Dispute Arbitration</h1>
      {disputes.length === 0 ? (
        <EmptyState icon={Scale} title="No disputes" description="All active contracts are running smoothly." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            {disputes.map((d) => (
              <Card key={d.id} className="space-y-3">
                <div className="flex items-center justify-between">
                  <Badge tone={d.status === 'open' ? 'error' : 'success'}>{d.status}</Badge>
                  <span className="font-mono text-sm font-bold">
                    {formatMoney(d.agreed_amount_cents, d.currency, currency, currencies)}
                  </span>
                </div>
                <div className="font-display text-lg font-bold">{d.job_title}</div>
                <div className="text-xs text-[var(--text-muted)]">
                  Client: {d.client_name} • Developer: {d.developer_name}
                </div>
                <p className="text-sm text-[var(--text-secondary)] bg-[var(--bg-subtle)] p-3 rounded-xl">
                  {d.reason}
                </p>
                {d.conversation_id && (
                  <Button size="sm" variant="outline" onClick={() => inspectChat(d.conversation_id)}>
                    Inspect Project Chat
                  </Button>
                )}

                {d.status === 'open' && (
                  <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
                    <Select label="Ruling" value={ruling} onChange={(e) => setRuling(e.target.value)}>
                      <option value="refund">Full Refund to Client</option>
                      <option value="release">Full Release to Developer</option>
                      <option value="split">50/50 Split</option>
                    </Select>
                    <Textarea
                      rows={2}
                      label="Logged Ruling Reason"
                      value={rulingReason}
                      onChange={(e) => setRulingReason(e.target.value)}
                      placeholder="Explain decision for audit trail..."
                    />
                    <Button size="sm" onClick={() => resolve(d.id)}>
                      Execute Ruling
                    </Button>
                  </div>
                )}
              </Card>
            ))}
          </div>

          <Card className="space-y-3 h-fit">
            <h2 className="font-display text-xl font-bold">Project Chat Transcript</h2>
            {selectedConvo.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">Select "Inspect Project Chat" on a dispute.</p>
            ) : (
              <div className="space-y-2 max-h-[500px] overflow-y-auto">
                {selectedConvo.map((m) => (
                  <div key={m.id} className="p-2.5 rounded-xl bg-[var(--bg-subtle)] text-xs">
                    <div className="font-bold">
                      {m.sender_name} ({m.sender_role})
                    </div>
                    <div className="mt-0.5">{m.body}</div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

export function AdminCatalogPage() {
  const { pushToast } = useApp();
  const [coupons, setCoupons] = useState([]);
  const [categories, setCategories] = useState([]);
  const [moderation, setModeration] = useState({ flaggedJobs: [], flaggedProfiles: [], flaggedMessages: [] });

  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState('percent');
  const [discountValue, setDiscountValue] = useState('10');

  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  const load = async () => {
    const [cp, ct, mod] = await Promise.all([
      apiRequest('/api/admin/coupons'),
      apiRequest('/api/marketplace/categories'),
      apiRequest('/api/admin/moderation'),
    ]);
    setCoupons(cp.coupons || []);
    setCategories(ct.categories || []);
    setModeration(mod);
  };

  useEffect(() => {
    load();
  }, []);

  const createCoupon = async (e) => {
    e.preventDefault();
    await apiRequest('/api/admin/coupons', {
      method: 'POST',
      body: JSON.stringify({
        code,
        discountType,
        discountValue: Number(discountValue),
      }),
    });
    setCode('');
    pushToast('Coupon created', code.toUpperCase());
    load();
  };

  const createCategory = async (e) => {
    e.preventDefault();
    const slug = catName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    await apiRequest('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify({ name: catName, slug, description: catDesc }),
    });
    setCatName('');
    setCatDesc('');
    pushToast('Category added', catName);
    load();
  };

  return (
    <div className="space-y-8">
      <h1 className="font-display text-3xl font-bold">Coupons, Categories & Moderation</h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="space-y-4">
          <h2 className="font-display text-xl font-bold">Coupon Engine</h2>
          <form onSubmit={createCoupon} className="grid grid-cols-3 gap-2 items-end">
            <Input label="Code" value={code} onChange={(e) => setCode(e.target.value)} required placeholder="SPRING20" />
            <Select label="Type" value={discountType} onChange={(e) => setDiscountType(e.target.value)}>
              <option value="percent">Percent (%)</option>
              <option value="fixed">Fixed (Cents)</option>
            </Select>
            <Input label="Value" type="number" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} required />
            <div className="col-span-3">
              <Button type="submit" size="sm">Create Coupon</Button>
            </div>
          </form>
          <div className="space-y-2 pt-2">
            {coupons.map((c) => (
              <div key={c.id} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-[var(--bg-subtle)]">
                <div>
                  <span className="font-mono font-bold">{c.code}</span> •{' '}
                  {c.discount_type === 'percent' ? `${c.discount_value}%` : `$${c.discount_value / 100}`} •{' '}
                  {c.uses_count} uses
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await apiRequest(`/api/admin/coupons/${c.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ active: !c.active }),
                    });
                    load();
                  }}
                >
                  {c.active ? 'Expire' : 'Activate'}
                </Button>
              </div>
            ))}
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="font-display text-xl font-bold">Service Categories</h2>
          <form onSubmit={createCategory} className="space-y-2">
            <Input label="Category Name" value={catName} onChange={(e) => setCatName(e.target.value)} required />
            <Input label="Description" value={catDesc} onChange={(e) => setCatDesc(e.target.value)} />
            <Button type="submit" size="sm">Add Category</Button>
          </form>
          <div className="space-y-2 pt-2 max-h-64 overflow-y-auto">
            {categories.map((cat) => (
              <div key={cat.id} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-[var(--bg-subtle)]">
                <div>
                  <div className="font-bold">{cat.name}</div>
                  <div className="text-[var(--text-muted)]">{cat.description}</div>
                </div>
                <button
                  onClick={async () => {
                    await apiRequest(`/api/admin/categories/${cat.id}`, { method: 'DELETE' });
                    load();
                  }}
                  className="text-[var(--semantic-error)] cursor-pointer p-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Content Moderation */}
      <Card className="space-y-3">
        <h2 className="font-display text-xl font-bold">Content Moderation Queue</h2>
        {moderation.flaggedJobs.length === 0 && moderation.flaggedMessages.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No flagged items in queue.</p>
        ) : (
          <div className="space-y-2">
            {moderation.flaggedMessages.map((m) => (
              <div key={m.id} className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-subtle)] text-xs">
                <div>
                  <strong>Flagged Message ({m.sender_email}):</strong> {m.body}
                  <div className="text-[var(--text-muted)]">Reason: {m.flag_reason}</div>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      await apiRequest('/api/admin/moderation/resolve', {
                        method: 'POST',
                        body: JSON.stringify({ targetType: 'message', targetId: m.id, action: 'dismiss' }),
                      });
                      load();
                    }}
                  >
                    Dismiss
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={async () => {
                      await apiRequest('/api/admin/moderation/resolve', {
                        method: 'POST',
                        body: JSON.stringify({ targetType: 'message', targetId: m.id, action: 'remove' }),
                      });
                      load();
                    }}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

export function AdminHealthAuditPage() {
  const { user } = useApp();
  const [health, setHealth] = useState(null);
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    Promise.all([apiRequest('/api/admin/health'), apiRequest('/api/admin/audit-logs')]).then(
      ([h, l]) => {
        setHealth(h);
        setLogs(l.logs || []);
      }
    );
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold">System Health & Audit Log</h1>

      {health && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card>
            <div className="text-xs uppercase text-[var(--text-muted)]">API Status</div>
            <div className="font-mono text-xl font-bold mt-1 text-[var(--semantic-success)]">
              {health.status}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">DB: {health.dbEngine}</div>
          </Card>
          <Card>
            <div className="text-xs uppercase text-[var(--text-muted)]">Uptime / Requests</div>
            <div className="font-mono text-xl font-bold mt-1">
              {health.uptimeSeconds}s / {health.totalRequests}
            </div>
          </Card>
          <Card>
            <div className="text-xs uppercase text-[var(--text-muted)]">Error Rate</div>
            <div className="font-mono text-xl font-bold mt-1">{health.errorRatePercent}%</div>
          </Card>
          <Card>
            <div className="text-xs uppercase text-[var(--text-muted)]">Webhooks</div>
            <div className="font-mono text-xl font-bold mt-1">{health.webhookStatus}</div>
            <div className="text-[11px] text-[var(--text-muted)]">{health.processedWebhooks} processed</div>
          </Card>
        </div>
      )}

      <Card className="space-y-3">
        <h2 className="font-display text-xl font-bold">Immutable Admin Audit Log</h2>
        <div className="space-y-2 max-h-[420px] overflow-y-auto">
          {logs.map((l) => (
            <div key={l.id} className="flex flex-wrap justify-between gap-2 py-2 border-b last:border-b-0 border-[var(--border-subtle)] text-xs">
              <div>
                <Badge tone="accent">{l.action}</Badge>{' '}
                <span className="font-mono">{l.target_type}:{l.target_id}</span> by{' '}
                <span className="font-semibold">{l.actor_email || 'system'}</span>
              </div>
              <span className="font-mono text-[var(--text-muted)]">
                {formatDateTime(l.created_at, user?.timezone)}
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
