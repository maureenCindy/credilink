import { useMemo } from 'react'
import { cn } from '@/lib/utils'
import { CURRENCY_LOCALE_MAP } from '@/lib/format'

interface MoneyValueProps {
  amount: number | string | null | undefined
  currency: string
  decimals?: number
  /** Tailwind classes for the wrapper. The amount inherits these. */
  className?: string
  /** Tailwind classes for the currency prefix. Defaults to a tiny muted style. */
  currencyClassName?: string
  /** Fallback when amount/currency is missing. */
  fallback?: string
}

/**
 * Renders a money value with the currency prefix at a smaller, muted size — so
 * `ZWL 20,000` reads as a tiny "ZWL" + a big "20,000" instead of one giant string
 * that overflows narrow cards. Uses Intl.NumberFormat.formatToParts() to split.
 */
export function MoneyValue({
  amount,
  currency,
  decimals = 0,
  className,
  currencyClassName,
  fallback = '—',
}: MoneyValueProps) {
  const num = useMemo(() => {
    if (amount == null) return null
    const n = typeof amount === 'string' ? parseFloat(amount) : amount
    return Number.isFinite(n) ? n : null
  }, [amount])

  const parts = useMemo(() => {
    if (num == null || !currency) return null
    const locale = CURRENCY_LOCALE_MAP[currency] || 'en-US'
    try {
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }).formatToParts(num)
    } catch {
      return null
    }
  }, [num, currency, decimals])

  if (!parts) return <span className={className}>{fallback}</span>

  return (
    <span className={cn('inline-flex items-baseline gap-1 whitespace-nowrap', className)}>
      {parts.map((part, i) => {
        if (part.type === 'currency') {
          return (
            <span
              key={i}
              className={cn(
                'text-[0.55em] font-semibold uppercase tracking-wider text-muted-foreground',
                currencyClassName,
              )}
            >
              {part.value}
            </span>
          )
        }
        // Skip the literal space the formatter inserts between currency code and number —
        // we use flex `gap-1` instead so spacing stays consistent regardless of font sizes.
        if (part.type === 'literal' && part.value.trim() === '') {
          return null
        }
        return <span key={i}>{part.value}</span>
      })}
    </span>
  )
}
