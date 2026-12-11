export const DEFAULT_CURRENCIES = {
  USD: { code: 'USD', symbol: '$', rateFromUsd: 1.0 },
  EUR: { code: 'EUR', symbol: '€', rateFromUsd: 0.92 },
  GBP: { code: 'GBP', symbol: '£', rateFromUsd: 0.79 },
  CAD: { code: 'CAD', symbol: 'C$', rateFromUsd: 1.38 },
  AUD: { code: 'AUD', symbol: 'A$', rateFromUsd: 1.54 },
  CHF: { code: 'CHF', symbol: 'CHF ', rateFromUsd: 0.88 },
  SGD: { code: 'SGD', symbol: 'S$', rateFromUsd: 1.34 },
  JPY: { code: 'JPY', symbol: '¥', rateFromUsd: 152.0 },
};

export function convertCents(amountCents, fromCurrency = 'USD', toCurrency = 'USD', rates = DEFAULT_CURRENCIES) {
  const from = rates[fromCurrency] || rates.USD;
  const to = rates[toCurrency] || rates.USD;
  if (from.code === to.code) return amountCents;
  const usdCents = amountCents / from.rateFromUsd;
  return Math.round(usdCents * to.rateFromUsd);
}

export function formatMoney(amountCents, fromCurrency = 'USD', displayCurrency = 'USD', rates = DEFAULT_CURRENCIES) {
  const target = displayCurrency || fromCurrency || 'USD';
  const converted = convertCents(Number(amountCents || 0), fromCurrency || 'USD', target, rates);
  const divider = target === 'JPY' ? 1 : 100;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: target,
      maximumFractionDigits: target === 'JPY' ? 0 : 2,
    }).format(converted / divider);
  } catch {
    return `${target} ${(converted / divider).toFixed(2)}`;
  }
}

export function formatDateTime(iso, timezone = Intl.DateTimeFormat().resolvedOptions().timeZone, withTime = true) {
  if (!iso) return '—';
  try {
    const date = new Date(iso);
    const opts = withTime
      ? { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone || 'UTC' }
      : { dateStyle: 'medium', timeZone: timezone || 'UTC' };
    return new Intl.DateTimeFormat('en-US', opts).format(date);
  } catch {
    return new Date(iso).toLocaleDateString();
  }
}

export const JOB_STATUS_META = {
  draft: { label: 'Draft', tone: 'neutral' },
  open: { label: 'Open', tone: 'accent' },
  in_review: { label: 'In Review', tone: 'warning' },
  in_progress: { label: 'In Progress', tone: 'accent' },
  awaiting_approval: { label: 'Awaiting Approval', tone: 'warning' },
  completed: { label: 'Completed', tone: 'success' },
  disputed: { label: 'Disputed', tone: 'error' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

export const PROJECT_TYPE_LABELS = {
  landing_page: 'Landing Page',
  ecommerce: 'E-Commerce',
  web_app: 'Web App',
  redesign: 'Redesign',
  cms_site: 'WordPress / CMS',
  portfolio: 'Portfolio',
  seo_setup: 'SEO Setup',
};
