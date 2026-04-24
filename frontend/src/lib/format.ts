/** Map currency codes to locales that format them idiomatically */
const CURRENCY_LOCALE_MAP: Record<string, string> = {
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
