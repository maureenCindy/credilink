import { formatCurrency } from '@/lib/currency'
import { SectionHeader } from './SectionHeader'
import type { InvestorExposure } from '@/types/dashboard.types'

interface InvestorConcentrationProps {
  investorConcentration: InvestorExposure[]
  currency: string
}

export function InvestorConcentration({ investorConcentration, currency }: InvestorConcentrationProps) {
  return (
    <div>
      <SectionHeader label="Lender concentration" />
      <div className="rounded-lg border bg-card p-5">
        <h3 className="mb-3 text-sm font-medium">Portfolio exposure by Lender</h3>
        {investorConcentration.map((inv) => (
          <div key={inv.investorName} className="mb-3 last:mb-0">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">{inv.investorName}</span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-medium">{formatCurrency(inv.principalTotal, currency)}</span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                  inv.percentage >= 50
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
                    : 'bg-muted text-muted-foreground'
                }`}>
                  {inv.percentage}%
                </span>
              </div>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-amber-400 transition-all"
                style={{ width: `${inv.percentage}%` }}
              />
            </div>
          </div>
        ))}
        {investorConcentration.length === 1 && (
          <p className="mt-2 text-xs text-muted-foreground">
            Single lender holds entire portfolio exposure. Risk reduces as more lenders are onboarded.
          </p>
        )}
      </div>
    </div>
  )
}
