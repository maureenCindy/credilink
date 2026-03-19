import { formatCurrency } from '@/lib/currency'
import { SectionHeader } from './SectionHeader'
import type { InterestCostMetric } from '@/types/dashboard.types'

interface TotalInterestCostProps {
  totalInterestCost: InterestCostMetric
  currency: string
}

export function TotalInterestCost({ totalInterestCost, currency }: TotalInterestCostProps) {
  return (
    <div>
      <SectionHeader label="Total interest cost" />
      <div className="rounded-lg border bg-card p-5">
        {totalInterestCost.activated ? (
          <>
            <div className="mb-4">
              <p className="text-2xl font-light tracking-tight">{formatCurrency(totalInterestCost.totalInterest, currency)}</p>
              <p className="mt-1 text-xs text-muted-foreground">Total interest across all active loans</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Accrued</p>
                <p className="mt-1 font-mono text-sm font-medium">{formatCurrency(totalInterestCost.interestAccrued ?? 0, currency)}</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Remaining</p>
                <p className="mt-1 font-mono text-sm font-medium">{formatCurrency(totalInterestCost.interestRemaining ?? 0, currency)}</p>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="mb-4">
              <p className="text-2xl font-light tracking-tight">{formatCurrency(totalInterestCost.totalInterest, currency)}</p>
              <p className="mt-1 text-xs text-muted-foreground">Total interest across all active loans</p>
            </div>
            <div className="rounded-lg border border-dashed bg-muted/30 p-4 text-center">
              <p className="text-xs text-muted-foreground">
                Payment dates are needed to calculate the accrued/remaining split
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
