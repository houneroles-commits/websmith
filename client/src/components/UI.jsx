import React from 'react';
import { JOB_STATUS_META } from '../lib/format.js';

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  ...props
}) {
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-6 py-3 text-base',
  };

  const variants = {
    // Charcoal text on Performance Orange (#FF5A1F) guarantees >= 5.6:1 contrast
    primary:
      'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[#1C1C1E] font-semibold shadow-sm',
    secondary:
      'bg-[var(--text-primary)] text-[var(--bg-page)] hover:opacity-90 font-semibold',
    outline:
      'border border-[var(--border-strong)] bg-transparent text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] font-medium',
    ghost:
      'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] font-medium',
    danger:
      'bg-[var(--semantic-error)] text-[#FAF7F2] hover:opacity-90 font-semibold',
  };

  return (
    <button
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-lg transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${sizes[size]} ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({ children, className = '', padding = 'p-6', ...props }) {
  return (
    <div
      className={`rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] ${padding} transition-colors duration-150 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function Badge({ children, tone = 'neutral', className = '' }) {
  const tones = {
    neutral: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
    accent: 'bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent)]/30',
    success: 'bg-[var(--semantic-success-bg)] text-[var(--semantic-success)] border-transparent',
    warning: 'bg-[var(--semantic-warning-bg)] text-[var(--semantic-warning)] border-transparent',
    error: 'bg-[var(--semantic-error-bg)] text-[var(--semantic-error)] border-transparent',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${tones[tone] || tones.neutral} ${className}`}
    >
      {children}
    </span>
  );
}

export function StatusPill({ status }) {
  const meta = JOB_STATUS_META[status] || { label: status, tone: 'neutral' };
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

export function Input({ label, error, className = '', ...props }) {
  return (
    <label className="block space-y-1.5">
      {label && <span className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">{label}</span>}
      <input
        className={`w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none transition-colors ${className}`}
        {...props}
      />
      {error && <span className="block text-xs text-[var(--semantic-error)]">{error}</span>}
    </label>
  );
}

export function Textarea({ label, error, className = '', rows = 4, ...props }) {
  return (
    <label className="block space-y-1.5">
      {label && <span className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">{label}</span>}
      <textarea
        rows={rows}
        className={`w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none transition-colors ${className}`}
        {...props}
      />
      {error && <span className="block text-xs text-[var(--semantic-error)]">{error}</span>}
    </label>
  );
}

export function Select({ label, children, className = '', ...props }) {
  return (
    <label className="block space-y-1.5">
      {label && <span className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">{label}</span>}
      <select
        className={`w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none transition-colors ${className}`}
        {...props}
      >
        {children}
      </select>
    </label>
  );
}

export function SkeletonCard({ lines = 3 }) {
  return (
    <Card className="space-y-3">
      <div className="h-5 w-2/3 rounded-md skeleton" />
      {Array.from({ length: lines }).map((_, idx) => (
        <div key={idx} className={`h-3.5 rounded-md skeleton ${idx === lines - 1 ? 'w-1/2' : 'w-full'}`} />
      ))}
    </Card>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <Card className="text-center py-14 px-6 border-dashed">
      {Icon && (
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
          <Icon className="w-6 h-6" />
        </div>
      )}
      <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">{title}</h3>
      <p className="mt-2 max-w-md mx-auto text-sm text-[var(--text-muted)]">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </Card>
  );
}

export function Avatar({ name = '?', src = '', size = 'md' }) {
  const sizes = {
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-14 w-14 text-lg',
  };
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={`${sizes[size]} rounded-full object-cover border border-[var(--border-subtle)]`}
      />
    );
  }
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return (
    <div
      className={`${sizes[size]} rounded-full bg-[var(--bg-subtle)] border border-[var(--border-strong)] flex items-center justify-center font-semibold text-[var(--text-primary)]`}
    >
      {initials || '?'}
    </div>
  );
}
