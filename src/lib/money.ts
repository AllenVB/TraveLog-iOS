export const CURRENCIES = { TRY: '₺', EUR: '€', USD: '$', GBP: '£' } as const;
export type Currency = keyof typeof CURRENCIES;
export const isCurrency = (v: string): v is Currency => Object.hasOwn(CURRENCIES, v);

export const CATEGORIES = ['Ulaşım', 'Konaklama', 'Yemek', 'Etkinlik', 'Diğer'] as const;
export type Category = (typeof CATEGORIES)[number];

const MAX_MINOR = 100_000_000_000; // one billion, in hundredths

/**
 * Reads a typed amount in Turkish ("1.250,50") or plain ("1250.50") notation and returns it in
 * hundredths, or null when it is not a positive amount.
 */
export function parseAmount(text: string): number | null {
  let s = text.trim().replace(/\s/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const minor = Math.round(Number(s) * 100);
  return minor > 0 && minor <= MAX_MINOR ? minor : null;
}

export function formatAmount(minor: number, currency: Currency): string {
  const digits = minor % 100 === 0 ? 0 : 2;
  const number = (minor / 100).toLocaleString('tr-TR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${number} ${CURRENCIES[currency]}`;
}

/** Sums per currency; amounts in different currencies are never added together. */
export function totalsByCurrency(items: { amount: number; currency: Currency }[]): { currency: Currency; amount: number }[] {
  const totals = new Map<Currency, number>();
  for (const i of items) totals.set(i.currency, (totals.get(i.currency) ?? 0) + i.amount);
  return [...totals].map(([currency, amount]) => ({ currency, amount }));
}
