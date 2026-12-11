import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Search,
  Star,
  MapPin,
  Award,
  Briefcase,
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
  ExternalLink,
  Clock,
} from 'lucide-react';
import {
  Button,
  Card,
  Badge,
  StatusPill,
  Input,
  Select,
  SkeletonCard,
  EmptyState,
  Avatar,
} from '../components/UI.jsx';
import { apiRequest } from '../lib/api.js';
import { useApp } from '../context/AppContext.jsx';
import { formatMoney, formatDateTime, PROJECT_TYPE_LABELS } from '../lib/format.js';

export function BrowseJobsPage() {
  const [searchParams] = useSearchParams();
  const { user, currency, currencies } = useApp();
  const [jobs, setJobs] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [q, setQ] = useState('');
  const [projectType, setProjectType] = useState('');
  const [categoryId, setCategoryId] = useState(searchParams.get('categoryId') || '');
  const [skill, setSkill] = useState('');
  const [minBudgetUsd, setMinBudgetUsd] = useState('');
  const [sort, setSort] = useState('newest');

  const fetchJobs = async (targetPage = page) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('status', 'open');
      params.set('page', String(targetPage));
      params.set('limit', '8');
      if (q) params.set('q', q);
      if (projectType) params.set('projectType', projectType);
      if (categoryId) params.set('categoryId', categoryId);
      if (skill) params.set('skill', skill);
      if (minBudgetUsd) params.set('minBudget', String(Number(minBudgetUsd) * 100));
      if (sort) params.set('sort', sort);
      const data = await apiRequest(`/api/jobs?${params.toString()}`);
      setJobs(data.jobs || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    apiRequest('/api/marketplace/categories')
      .then((d) => setCategories(d.categories || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchJobs(page);
  }, [projectType, categoryId, sort, page]);

  useEffect(() => {
    const onNewJob = () => fetchJobs(1);
    window.addEventListener('ws:job_created', onNewJob);
    return () => window.removeEventListener('ws:job_created', onNewJob);
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Public Job Board</h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            {total} open project{total === 1 ? '' : 's'} with escrow-backed budgets.
          </p>
        </div>
        {user?.role === 'client' ? (
          <Link to="/client/post-job">
            <Button>Post a Project</Button>
          </Link>
        ) : !user ? (
          <Link to="/signup?role=developer">
            <Button>Sign up to Apply</Button>
          </Link>
        ) : null}
      </div>

      {/* Filters */}
      <Card padding="p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            fetchJobs(1);
          }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
        >
          <div className="lg:col-span-2">
            <Input
              label="Search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="React, Shopify, portfolio..."
            />
          </div>
          <Select label="Project Type" value={projectType} onChange={(e) => setProjectType(e.target.value)}>
            <option value="">All Types</option>
            {Object.entries(PROJECT_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </Select>
          <Select label="Category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
          <Input label="Skill" value={skill} onChange={(e) => setSkill(e.target.value)} placeholder="Next.js" />
          <Select label="Sort By" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="newest">Newest First</option>
            <option value="budget_desc">Highest Budget</option>
            <option value="budget_asc">Lowest Budget</option>
            <option value="deadline_asc">Soonest Deadline</option>
          </Select>
          <div className="sm:col-span-2 lg:col-span-6 flex items-center justify-between gap-3 pt-1">
            <div className="w-48">
              <Input
                label="Min Budget (USD)"
                type="number"
                value={minBudgetUsd}
                onChange={(e) => setMinBudgetUsd(e.target.value)}
                placeholder="1000"
              />
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setQ('');
                  setProjectType('');
                  setCategoryId('');
                  setSkill('');
                  setMinBudgetUsd('');
                  setSort('newest');
                  setPage(1);
                }}
              >
                Reset
              </Button>
              <Button type="submit">
                <Search className="w-4 h-4" />
                Apply Filters
              </Button>
            </div>
          </div>
        </form>
      </Card>

      {/* Results */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : jobs.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No matching projects found"
          description="Try broadening your skill or budget filters to discover more open briefs."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {jobs.map((job) => {
              const detailPath =
                user?.role === 'developer'
                  ? `/developer/jobs/${job.id}`
                  : user?.role === 'client'
                  ? `/client/jobs/${job.id}`
                  : `/jobs/${job.id}`;
              return (
                <Link key={job.id} to={detailPath} className="block">
                  <Card className="h-full hover:border-[var(--accent)] transition-colors flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <StatusPill status={job.status} />
                          <span className="text-xs text-[var(--text-muted)]">
                            {PROJECT_TYPE_LABELS[job.project_type] || job.project_type}
                          </span>
                        </div>
                        <span className="font-mono text-sm font-bold text-[var(--accent-text)]">
                          {formatMoney(job.budget_min_cents, job.currency, currency, currencies)}
                          {job.budget_max_cents > job.budget_min_cents &&
                            ` – ${formatMoney(job.budget_max_cents, job.currency, currency, currencies)}`}
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-bold mt-3">{job.title}</h3>
                      <p className="text-sm text-[var(--text-secondary)] mt-2 line-clamp-3">
                        {job.description}
                      </p>
                    </div>
                    <div className="space-y-3 pt-3 border-t border-[var(--border-subtle)]">
                      <div className="flex flex-wrap gap-1.5">
                        {(job.skills || []).map((s) => (
                          <Badge key={s}>{s}</Badge>
                        ))}
                      </div>
                      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                        <span>
                          {job.client_company || job.client_name} ({job.client_country})
                        </span>
                        <span>
                          Due {formatDateTime(job.deadline, user?.timezone, false)} • {job.applicant_count || 0} bids
                        </span>
                      </div>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <span className="text-xs font-mono text-[var(--text-muted)]">
                Page {page} of {totalPages}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/**
 * Developer Discovery Page matching developer_discovery.html
 */
export function DevelopersPage() {
  const { currency, currencies, onlineUsers } = useApp();
  const [developers, setDevelopers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('recommended');
  const [skillFilter, setSkillFilter] = useState('all');
  const [rateFilter, setRateFilter] = useState('all');
  const [expFilter, setExpFilter] = useState('all');

  useEffect(() => {
    apiRequest('/api/marketplace/developers')
      .then((d) => setDevelopers(d.developers || []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = developers
    .filter((d) => {
      if (search) {
        const hay = `${d.full_name} ${d.headline} ${d.bio} ${(d.skills || []).join(' ')}`.toLowerCase();
        if (!hay.includes(search.toLowerCase())) return false;
      }
      if (skillFilter !== 'all') {
        if (!(d.skills || []).some((s) => s.toLowerCase().includes(skillFilter.toLowerCase()))) return false;
      }
      if (rateFilter === 'under-90' && d.hourly_rate_cents >= 9000) return false;
      if (rateFilter === '90-120' && (d.hourly_rate_cents < 9000 || d.hourly_rate_cents > 12000)) return false;
      if (rateFilter === 'over-120' && d.hourly_rate_cents <= 12000) return false;
      if (expFilter === 'senior' && (d.years_experience || 0) < 5) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'rating') return (b.avg_rating || 0) - (a.avg_rating || 0);
      if (sortBy === 'price-asc') return a.hourly_rate_cents - b.hourly_rate_cents;
      if (sortBy === 'price-desc') return b.hourly_rate_cents - a.hourly_rate_cents;
      return (b.reputation_score || 0) - (a.reputation_score || 0);
    });

  return (
    <div className="space-y-8">
      {/* Discovery Header + Search & Sort */}
      <section className="flex flex-col gap-6 border-b border-[var(--border-subtle)] pb-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold">Discover developers</h1>
            <p className="text-base text-[var(--text-secondary)] mt-1.5">
              Search vetted engineers across international timezones.
            </p>
          </div>
          <p className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
            Showing {filtered.length} of {developers.length} developers
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-9 relative flex items-center">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search skills, names, or technologies (e.g. React, Next.js, Shopify, Marcus)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] text-sm focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <Select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="recommended">Sort: Recommended</option>
              <option value="rating">Sort: Highest Rating</option>
              <option value="price-asc">Sort: Rate Low to High</option>
              <option value="price-desc">Sort: Rate High to Low</option>
            </Select>
          </div>
        </div>
      </section>

      {/* Filters + Developer Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Filter Rail */}
        <aside className="lg:col-span-3 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl p-5 flex flex-col gap-5">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <h2 className="font-bold text-sm">Filters</h2>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSkillFilter('all');
                setRateFilter('all');
                setExpFilter('all');
              }}
              className="text-xs font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
            >
              Reset
            </button>
          </div>

          <Select label="Primary Skill" value={skillFilter} onChange={(e) => setSkillFilter(e.target.value)}>
            <option value="all">All Technologies</option>
            <option value="React">React</option>
            <option value="Next.js">Next.js</option>
            <option value="TypeScript">TypeScript</option>
            <option value="Node.js">Node.js</option>
            <option value="Webflow">Webflow</option>
            <option value="Technical SEO">Technical SEO</option>
          </Select>

          <Select label="Hourly Rate (USD)" value={rateFilter} onChange={(e) => setRateFilter(e.target.value)}>
            <option value="all">Any Rate</option>
            <option value="under-90">Under $90/hr</option>
            <option value="90-120">$90 – $120/hr</option>
            <option value="over-120">$120+/hr</option>
          </Select>

          <div className="space-y-2">
            <span className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Experience
            </span>
            {[
              { id: 'all', label: 'All Levels' },
              { id: 'senior', label: 'Senior (5+ yrs)' },
            ].map((opt) => (
              <label key={opt.id} className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="radio"
                  name="exp"
                  checked={expFilter === opt.id}
                  onChange={() => setExpFilter(opt.id)}
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        </aside>

        {/* Developer Cards */}
        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={Award}
              title="No matching developers"
              description="Try clearing your search or rate filters."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filtered.map((dev) => {
                const isOnline = onlineUsers.includes(dev.user_id);
                return (
                  <Card key={dev.user_id} className="flex flex-col justify-between gap-4 hover:border-[var(--accent)] transition-colors">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={dev.full_name} src={dev.avatar_url} />
                          <div>
                            <div className="flex items-center gap-1.5 font-bold text-base">
                              <span>{dev.full_name}</span>
                              {isOnline && (
                                <span className="w-2 h-2 rounded-full bg-[var(--semantic-success)]" title="Online" />
                              )}
                            </div>
                            <div className="text-xs text-[var(--text-muted)] flex items-center gap-1">
                              <MapPin className="w-3 h-3" /> {dev.country} • {dev.timezone}
                            </div>
                          </div>
                        </div>
                        <Badge tone="success">{dev.availability}</Badge>
                      </div>
                      <div className="text-xs font-semibold">{dev.headline}</div>
                      <p className="text-xs text-[var(--text-secondary)] line-clamp-2">{dev.bio}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {(dev.skills || []).map((s) => (
                          <span
                            key={s}
                            className="font-mono text-[11px] px-2 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)]"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
                      <div>
                        <div className="font-mono text-sm font-bold text-[var(--accent-text)]">
                          {formatMoney(dev.hourly_rate_cents, 'USD', currency, currencies)}/hr
                        </div>
                        <div className="text-xs text-[var(--text-muted)]">
                          {Number(dev.avg_rating || 0).toFixed(1)} ★ ({dev.total_reviews || 0} reviews)
                        </div>
                      </div>
                      <Link to={`/developers/${dev.user_id}`}>
                        <Button size="sm" variant="primary">View Profile</Button>
                      </Link>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

/**
 * Developer Public Profile Page matching developer_profile.html
 */
export function DeveloperPublicProfilePage() {
  const { id } = useParams();
  const { user, currency, currencies } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest(`/api/marketplace/developers/${id}`)
      .then(setData)
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <SkeletonCard lines={6} />;
  if (!data?.developer) return <EmptyState title="Developer not found" description="Profile unavailable." />;

  const dev = data.developer;
  const reviews = data.reviews || [];

  return (
    <div className="space-y-8">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
        <Link to="/developers" className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]">
          <ArrowLeft className="w-3.5 h-3.5" />
          Find Developers
        </Link>
        <span>/</span>
        <span className="text-[var(--text-primary)] font-semibold">{dev.full_name}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Main Column */}
        <div className="lg:col-span-8 space-y-6">
          <Card className="p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <Avatar name={dev.full_name} src={dev.avatar_url} size="lg" />
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="font-display text-2xl sm:text-3xl font-bold">{dev.full_name}</h1>
                    <CheckCircle2 className="w-5 h-5 text-[var(--accent-text)]" title="Vetted Engineer" />
                  </div>
                  <p className="text-sm text-[var(--text-secondary)] mt-0.5">{dev.headline}</p>
                  <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-[var(--text-muted)]">
                    <span>{dev.country} ({dev.timezone})</span>
                    <span>•</span>
                    <span>{dev.years_experience || 5}+ years experience</span>
                  </div>
                </div>
              </div>
              <Badge tone="success">{dev.availability}</Badge>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5 border-t border-[var(--border-subtle)]">
              <div>
                <div className="text-xs text-[var(--text-muted)]">Rating</div>
                <div className="font-mono text-lg font-bold mt-0.5">
                  {Number(dev.avg_rating || 0).toFixed(1)} ★ ({dev.total_reviews || 0})
                </div>
              </div>
              <div>
                <div className="text-xs text-[var(--text-muted)]">Completed Projects</div>
                <div className="font-mono text-lg font-bold mt-0.5">{dev.completed_projects || 0} shipped</div>
              </div>
              <div>
                <div className="text-xs text-[var(--text-muted)]">Completion Rate</div>
                <div className="font-mono text-lg font-bold text-[var(--semantic-success)] mt-0.5">
                  {Math.round(dev.completion_rate || 100)}%
                </div>
              </div>
              <div>
                <div className="text-xs text-[var(--text-muted)]">Languages</div>
                <div className="text-sm font-bold mt-0.5">{(dev.languages || ['English']).join(', ')}</div>
              </div>
            </div>
          </Card>

          <Card className="p-6 sm:p-8 space-y-3">
            <h2 className="font-display text-xl font-bold">About</h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed whitespace-pre-wrap">{dev.bio}</p>
          </Card>

          <Card className="p-6 sm:p-8 space-y-4">
            <h2 className="font-display text-xl font-bold">Skills & Technologies</h2>
            <div className="flex flex-wrap gap-2">
              {(dev.skills || []).map((s) => (
                <span
                  key={s}
                  className="font-mono text-xs px-3 py-1.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)]"
                >
                  {s}
                </span>
              ))}
            </div>
          </Card>

          {(dev.portfolio_items || []).length > 0 && (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold">Portfolio Projects</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {dev.portfolio_items.map((item, idx) => (
                  <Card key={idx} className="space-y-2">
                    <div className="font-bold text-base">{item.title}</div>
                    <p className="text-xs text-[var(--text-secondary)]">{item.description}</p>
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-text)] hover:underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> View Case Study
                      </a>
                    )}
                  </Card>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold">Client Reviews ({reviews.length})</h2>
            {reviews.length === 0 ? (
              <Card><p className="text-xs text-[var(--text-muted)]">No written reviews yet.</p></Card>
            ) : (
              reviews.map((r) => (
                <Card key={r.id} className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold">{r.client_name} {r.client_company ? `• ${r.client_company}` : ''}</span>
                    <span className="font-mono font-bold text-[var(--accent-text)]">{r.score}.0 ★</span>
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">Project: {r.job_title}</div>
                  <p className="text-sm text-[var(--text-secondary)]">{r.review_text}</p>
                </Card>
              ))
            )}
          </div>
        </div>

        {/* Sticky Action Sidebar */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24">
          <Card className="p-6 space-y-5">
            <div className="flex items-baseline justify-between border-b border-[var(--border-subtle)] pb-4">
              <div>
                <div className="text-xs text-[var(--text-muted)]">Hourly Rate</div>
                <div className="font-mono text-2xl font-bold text-[var(--accent-text)]">
                  {formatMoney(dev.hourly_rate_cents, 'USD', currency, currencies)}/hr
                </div>
              </div>
              <div className="text-right text-xs text-[var(--text-muted)]">
                <Clock className="w-3.5 h-3.5 inline mr-1" />
                ~{dev.avg_response_minutes || 30}m response
              </div>
            </div>

            <div className="space-y-2.5 text-xs text-[var(--text-secondary)]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[var(--semantic-success)]" />
                <span>Protected by Websmith Milestone Escrow</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[var(--accent-text)]" />
                <span>Reputation Score: {Math.round(dev.reputation_score || 0)}/100</span>
              </div>
            </div>

            <Link to={user?.role === 'client' ? '/client/post-job' : '/signup?role=client'} className="block">
              <Button className="w-full" size="lg">
                Post a Project to Hire
              </Button>
            </Link>
          </Card>
        </aside>
      </div>
    </div>
  );
}
