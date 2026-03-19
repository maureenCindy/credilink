import { formatCurrency } from '@/lib/currency'
import { SectionHeader } from './SectionHeader'
import type { MaturityBand } from '@/types/dashboard.types'

interface MaturingSoonSectionProps {
  maturingSoon: MaturityBand[]
  currency: string
}

export function MaturingSoonSection({ maturingSoon, currency }: MaturingSoonSectionProps) {
  return (
    <div>
      <SectionHeader label="Maturing soon" />
      <div className="rounded-lg border bg-card p-5">
        {maturingSoon.every((b) => b.loans.length === 0) ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No loans maturing in the next 90 days</p>
        ) : (
          maturingSoon.map((band) => (
            <MaturingBandSection key={band.label} band={band} currency={currency} />
          ))
        )}
      </div>
    </div>
  )
}

function MaturingBandSection({
  band,
  currency,
}: {
  band: MaturityBand
  currency: string
}) {
  if (band.loans.length === 0) return null
  return (
    <div className="mb-3 last:mb-0">
      <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{band.label}</p>
      {band.loans.map((loan) => (
        <div key={loan.loanCode} className="flex items-center gap-3 border-b py-2.5 text-sm last:border-0">
          <span className="min-w-25 font-mono text-xs text-muted-foreground">{loan.loanCode}</span>
          <span className="flex-1">{loan.investorName}</span>
          {loan.isBullet && (
            <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-medium text-purple-700 dark:bg-purple-900/30 dark:text-purple-300">
              Bullet
            </span>
          )}
          <span className="min-w-20 text-right font-mono text-xs font-medium">
            {formatCurrency(loan.maturityAmount, currency)}
          </span>
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
            loan.daysRemaining <= 30 ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300'
          }`}>
            {loan.daysRemaining}d
          </span>
        </div>
      ))}
    </div>
  )
}
