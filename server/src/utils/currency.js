/**
 * International Multi-Currency Exchange Rates (base: USD)
 * Platform serves international clients & developers outside Kenya.
 */
export const SUPPORTED_CURRENCIES = {
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', rateFromUsd: 1.0 },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', rateFromUsd: 0.92 },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound', rateFromUsd: 0.79 },
  CAD: { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', rateFromUsd: 1.38 },
  AUD: { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', rateFromUsd: 1.54 },
  CHF: { code: 'CHF', symbol: 'CHF ', name: 'Swiss Franc', rateFromUsd: 0.88 },
  SGD: { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', rateFromUsd: 1.34 },
  JPY: { code: 'JPY', symbol: '¥', name: 'Japanese Yen', rateFromUsd: 152.0 },
};

export function convertCents(amountCents, fromCurrency = 'USD', toCurrency = 'USD') {
  const from = SUPPORTED_CURRENCIES[fromCurrency] || SUPPORTED_CURRENCIES.USD;
  const to = SUPPORTED_CURRENCIES[toCurrency] || SUPPORTED_CURRENCIES.USD;
  if (from.code === to.code) return amountCents;
  const usdCents = amountCents / from.rateFromUsd;
  return Math.round(usdCents * to.rateFromUsd);
}
