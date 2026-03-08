export const SUPPORTED_CURRENCIES = [
  'USD',
  'EUR',
  'GBP',
  'KES',
  'UGX',
  'TZS',
  'ZAR',
  'NGN',
] as const;

export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export function formatCurrency(
  amount: number,
  currency: string = 'USD',
): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
