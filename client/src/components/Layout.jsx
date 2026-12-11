import React, { useState } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  Sun,
  Moon,
  Bell,
  Menu,
  X,
  LogOut,
  Globe,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { Button, Badge } from './UI.jsx';
import { formatDateTime } from '../lib/format.js';

export function BrandLogo({ size = 32, onDark = false }) {
  return (
    <div className="flex items-center gap-2.5 shrink-0">
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill="#FF5A1F" />
        <path
          d="M6.5 10.5L11 21.5L16 12.5L21 21.5L25.5 10.5"
          stroke="#FAF7F2"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M10.5 24.5H21.5" stroke="#1C1C1E" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      <span className="font-display text-lg font-bold tracking-tight">
        <span className={onDark ? 'text-[#FAF7F2]' : 'text-[var(--text-primary)]'}>WEB</span>
        <span className="text-[var(--accent)]">SMITH</span>
      </span>
    </div>
  );
}

export function Layout({ children }) {
  const {
    user,
    impersonatedBy,
    stopImpersonation,
    theme,
    toggleTheme,
    currency,
    currencies,
    changeCurrency,
    notifications,
    markNotificationsRead,
    toasts,
    logout,
  } = useApp();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const isLanding = location.pathname === '/';
  const isFullBleed =
    isLanding || ['/login', '/signup', '/reset-password'].includes(location.pathname);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const publicNavLinks = [
    { to: '/how-it-works', label: 'How it works' },
    { to: '/for-clients', label: 'For clients' },
    { to: '/for-developers', label: 'For developers' },
    { to: '/features', label: 'Features' },
    { to: '/pricing', label: 'Pricing' },
    { to: '/faq', label: 'FAQ' },
  ];

  const roleLinks = !user
    ? [
        { to: '/browse', label: 'Browse Jobs' },
        { to: '/developers', label: 'Find Developers' },
      ]
    : user.role === 'client'
    ? [
        { to: '/client/dashboard', label: 'Dashboard' },
        { to: '/client/jobs', label: 'My Jobs' },
        { to: '/client/post-job', label: 'Post a Job' },
        { to: '/developers', label: 'Find Developers' },
        { to: '/messages', label: 'Messages' },
        { to: '/client/profile', label: 'Profile' },
      ]
    : user.role === 'developer'
    ? [
        { to: '/developer/dashboard', label: 'Dashboard' },
        { to: '/developer/jobs', label: 'Job Board' },
        { to: '/developer/applications', label: 'Applications' },
        { to: '/messages', label: 'Messages' },
        { to: '/developer/payments', label: 'Payments' },
        { to: '/developer/profile', label: 'Profile' },
      ]
    : [
        { to: '/admin/overview', label: 'Overview & KPIs' },
        { to: '/admin/users', label: 'Users' },
        { to: '/admin/disputes', label: 'Disputes' },
        { to: '/admin/catalog', label: 'Coupons & Categories' },
        { to: '/admin/health', label: 'Health & Audit' },
      ];

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-page)] text-[var(--text-primary)]">
      {impersonatedBy && (
        <div className="bg-[var(--accent)] text-[#1C1C1E] px-4 py-2 text-xs font-semibold flex items-center justify-center gap-3">
          <ShieldAlert className="w-4 h-4" />
          <span>Support Impersonation Active — Viewing as {user?.email}</span>
          <button
            onClick={stopImpersonation}
            className="underline font-bold cursor-pointer hover:opacity-80"
          >
            Exit Support View
          </button>
        </div>
      )}

      <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 backdrop-blur-xl shadow-[0_1px_12px_rgba(11,15,25,0.04)] dark:shadow-[0_1px_16px_rgba(0,0,0,0.35)]">
        <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-[var(--accent)]/60 to-transparent" />
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-7">
            <Link to="/" className="focus-visible:outline-2 focus-visible:outline-[var(--accent)] rounded">
              <BrandLogo />
            </Link>

            <nav className="hidden lg:flex items-center gap-1" aria-label="Primary navigation">
              {(!user ? publicNavLinks : roleLinks).map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  className={({ isActive }) =>
                    `px-2.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Multi-currency selector */}
            <div className="hidden sm:flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5">
              <Globe className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <select
                aria-label="Display currency"
                value={currency}
                onChange={(e) => changeCurrency(e.target.value)}
                className="bg-transparent text-xs font-mono font-medium focus:outline-none cursor-pointer"
              >
                {Object.keys(currencies).map((code) => (
                  <option
                    key={code}
                    value={code}
                    className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  >
                    {code}
                  </option>
                ))}
              </select>
            </div>

            {/* Light/Dark toggle */}
            <button
              onClick={toggleTheme}
              aria-label="Toggle light/dark mode"
              className="p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            {user ? (
              <>
                {/* Notifications */}
                <div className="relative">
                  <button
                    onClick={() => setNotifOpen((v) => !v)}
                    aria-label="Notifications"
                    className="relative p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-[var(--accent)] text-[#1C1C1E] text-[10px] font-bold flex items-center justify-center">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xl p-3 z-50">
                      <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--border-subtle)]">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          Notifications
                        </span>
                        {unreadCount > 0 && (
                          <button
                            onClick={markNotificationsRead}
                            className="text-xs font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
                          >
                            Mark all read
                          </button>
                        )}
                      </div>
                      <div className="max-h-80 overflow-y-auto space-y-2">
                        {notifications.length === 0 ? (
                          <p className="text-xs text-[var(--text-muted)] py-6 text-center">
                            No notifications yet.
                          </p>
                        ) : (
                          notifications.slice(0, 10).map((n) => (
                            <div
                              key={n.id}
                              onClick={() => {
                                setNotifOpen(false);
                                if (n.link) navigate(n.link);
                              }}
                              className={`p-2.5 rounded-xl cursor-pointer transition-colors ${
                                n.is_read ? 'bg-transparent hover:bg-[var(--bg-subtle)]' : 'bg-[var(--accent-soft)]'
                              }`}
                            >
                              <div className="text-xs font-semibold">{n.title}</div>
                              <div className="text-xs text-[var(--text-secondary)] mt-0.5">{n.body}</div>
                              <div className="text-[10px] font-mono text-[var(--text-muted)] mt-1">
                                {formatDateTime(n.created_at, user.timezone)}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="hidden md:flex items-center gap-2 pl-2 border-l border-[var(--border-subtle)]">
                  <Badge tone="accent">{user.role}</Badge>
                  <button
                    onClick={handleLogout}
                    title="Log out"
                    className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Log in
                  </Button>
                </Link>
                <Link to="/signup">
                  <Button variant="primary" size="sm">
                    Sign up
                  </Button>
                </Link>
              </div>
            )}

            <button
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg border border-[var(--border-subtle)] cursor-pointer"
              aria-label="Toggle navigation"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-4 space-y-2">
            {(!user ? publicNavLinks : roleLinks).map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-[var(--bg-subtle)]"
              >
                {item.label}
              </NavLink>
            ))}
            {user ? (
              <button
                onClick={() => {
                  setMobileOpen(false);
                  handleLogout();
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-[var(--semantic-error)] hover:bg-[var(--bg-subtle)]"
              >
                Log Out ({user.email})
              </button>
            ) : (
              <div className="pt-2 flex gap-2">
                <Link to="/login" onClick={() => setMobileOpen(false)} className="flex-1">
                  <Button variant="outline" className="w-full">
                    Log in
                  </Button>
                </Link>
                <Link to="/signup" onClick={() => setMobileOpen(false)} className="flex-1">
                  <Button variant="primary" className="w-full">
                    Sign up
                  </Button>
                </Link>
              </div>
            )}
          </div>
        )}
      </header>

      <main className={isFullBleed ? 'flex-1 w-full' : 'flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8'}>
        {children}
      </main>

      <footer className={`bg-[var(--bg-subtle)] border-t border-[var(--border-subtle)] ${isFullBleed ? '' : 'mt-12'}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-12 grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4 flex flex-col gap-3">
            <BrandLogo size={28} />
            <p className="text-sm text-[var(--text-secondary)]">Find talent. Build better.</p>
            <p className="text-xs text-[var(--text-muted)]">
              International website craft marketplace with Stripe Connect escrow, multi-currency FX, and timezone-aware collaboration.
            </p>
          </div>
          <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-8 text-sm">
            <div className="flex flex-col gap-2.5">
              <p className="font-semibold text-xs uppercase tracking-wider text-[var(--text-muted)]">Marketplace</p>
              <Link to="/developers" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Find Developers</Link>
              <Link to="/browse" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Public Job Board</Link>
              <Link to="/pricing" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Pricing & Fees</Link>
            </div>
            <div className="flex flex-col gap-2.5">
              <p className="font-semibold text-xs uppercase tracking-wider text-[var(--text-muted)]">Platform</p>
              <Link to="/how-it-works" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">How It Works</Link>
              <Link to="/for-clients" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">For Clients</Link>
              <Link to="/for-developers" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">For Developers</Link>
            </div>
            <div className="flex flex-col gap-2.5">
              <p className="font-semibold text-xs uppercase tracking-wider text-[var(--text-muted)]">Trust & Help</p>
              <Link to="/features" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Platform Features</Link>
              <Link to="/faq" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">FAQ & Policies</Link>
              <Link to="/login" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Sign In</Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Live Toast Stack */}
      <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-lg p-3.5 fade-in-up"
          >
            <div className="text-xs font-bold text-[var(--accent-text)]">{t.title}</div>
            {t.body && <div className="text-xs text-[var(--text-secondary)] mt-0.5">{t.body}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}
