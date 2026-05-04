/** Map currency codes to locales that format them idiomatically */
export const CURRENCY_LOCALE_MAP: Record<string, string> = {
  USD: 'en-US',
  EUR: 'de-DE',
  GBP: 'en-GB',
  ZAR: 'en-ZA',
  ZWL: 'en-ZW',
  ZWG: 'en-ZW',
  BWP: 'en-BW',
  KES: 'en-KE',
  NGN: 'en-NG',
  GHS: 'en-GH',
  TZS: 'en-TZ',
  UGX: 'en-UG',
  MZN: 'pt-MZ',
  ZMW: 'en-ZM',
  MWK: 'en-MW',
  RWF: 'en-RW',
  ETB: 'am-ET',
  EGP: 'ar-EG',
  MAD: 'ar-MA',
  AED: 'ar-AE',
  INR: 'en-IN',
  CNY: 'zh-CN',
  JPY: 'ja-JP',
  AUD: 'en-AU',
  CAD: 'en-CA',
  CHF: 'de-CH',
  BRL: 'pt-BR',
  MXN: 'es-MX',
  SGD: 'en-SG',
  HKD: 'en-HK',
  SEK: 'sv-SE',
  NOK: 'nb-NO',
  NZD: 'en-NZ',
}

export function formatCurrency(amount: number | string | null | undefined, currency: string, decimals = 2): string {
  if (amount == null) return '—'
  const num = typeof amount === 'string' ? parseFloat(amount) : amount
  if (isNaN(num) || !currency) return '—'
  const locale = CURRENCY_LOCALE_MAP[currency] || 'en-US'
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(num)
  } catch {
    return '—'
  }
}

/**
 * Number-only money format (no currency symbol or code). Use in dense tabular layouts where
 * the currency context is established once elsewhere (column header, toolbar caption) and
 * repeating it on every row would inflate column widths and force horizontal scroll.
 */
export function formatAmount(amount: number | string | null | undefined, decimals = 2): string {
  if (amount == null) return '—'
  const num = typeof amount === 'string' ? parseFloat(amount) : amount
  if (isNaN(num)) return '—'
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'decimal',
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(num)
  } catch {
    return '—'
  }
}

/**
 * Format a percentage with adaptive precision so big and tiny values both read clearly.
 * - ≥0.1 → 1 decimal (e.g. `25.0%`)
 * - ≥0.0001 → 4 decimals (e.g. `0.0178%`)
 * - smaller → 6 decimals (e.g. `0.000005%`)
 * - 0 → `0.0%`
 *
 * Pass `kind: 'integer'` to use 0 decimals at the integer scale (e.g. capacity bar `60%`),
 * still adding precision only when sub-percent.
 */
export function formatPct(value: number, kind: 'standard' | 'integer' = 'standard'): string {
  if (!Number.isFinite(value)) return '—'
  if (value === 0) return kind === 'integer' ? '0%' : '0.0%'
  const abs = Math.abs(value)
  if (kind === 'integer' && abs >= 1) return `${value.toFixed(0)}%`
  if (abs >= 0.1) return `${value.toFixed(1)}%`
  if (abs >= 0.0001) return `${value.toFixed(4)}%`
  return `${value.toFixed(6)}%`
}
