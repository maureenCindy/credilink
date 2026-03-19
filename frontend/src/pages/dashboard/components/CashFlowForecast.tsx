import { formatCurrency } from '@/lib/currency'
import { SectionHeader } from './SectionHeader'
import type { ForecastBand } from '@/types/dashboard.types'

interface CashFlowForecastProps {
  cashFlowForecast: ForecastBand[]
  currency: string
}

export function CashFlowForecast({ cashFlowForecast, currency }: CashFlowForecastProps) {
  const maxForecast = Math.max(...cashFlowForecast.map((b) => b.amount), 1)

  return (
    <div>
      <SectionHeader label="Cash flow forecast" />
      <div className="rounded-lg border bg-card p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-medium">Upcoming repayment obligations</h3>
        </div>
        {cashFlowForecast.map((band, i) => (
          <ForecastRow
            key={band.label}
            band={band}
            max={maxForecast}
            currency={currency}
            color={i === 2 && band.amount > cashFlowForecast[0].amount * 2 ? '#E85555' : '#2EAE6B'}
          />
        ))}
      </div>
    </div>
  )
}

function ForecastRow({
  band,
  max,
  currency,
  color,
}: {
  band: ForecastBand
  max: number
  currency: string
  color: string
}) {
  const pct = max > 0 ? (band.amount / max) * 100 : 0
  return (
    <div className="border-b py-2.5 last:border-0">
      <div className="flex items-center gap-3">
        <span className="min-w-22.5 text-xs text-muted-foreground">{band.label}</span>
        <div className="flex-1">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
          </div>
        </div>
        <span className="min-w-30 text-right font-mono text-xs font-medium">
          {formatCurrency(band.amount, currency)}
          <span className="ml-1 font-normal text-muted-foreground">· {band.count}</span>
        </span>
      </div>
      {band.bulletMaturities.length > 0 && (
        <div className="ml-25.5 mt-1 flex flex-wrap gap-2">
          {band.bulletMaturities.map((bl) => (
            <span key={bl.loanCode} className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] text-amber-700 dark:bg-amber-900/20 dark:text-amber-400">
              Bullet maturity: {bl.loanCode} — {formatCurrency(bl.maturityAmount, currency)}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
