import type { CollectionRateMetric, InterestCostMetric } from '@/types/dashboard.types'

interface ActivatingMetricsProps {
  collectionRate: CollectionRateMetric
  totalInterestCost: InterestCostMetric
}

export function ActivatingMetrics({ collectionRate, totalInterestCost }: ActivatingMetricsProps) {
  if (collectionRate.activated && totalInterestCost.activated) return null

  return (
    <div>
      <p className="mb-2.5 text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
        Activating as data becomes available
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {!collectionRate.activated && (
          <PlaceholderCard title="Collection rate" sub="Activates once repayments become due on active loans" />
        )}
        {!totalInterestCost.activated && (
          <PlaceholderCard title="Interest accrued vs remaining" sub="Activates once a loan has disbursement and maturity dates" />
        )}
      </div>
    </div>
  )
}

function PlaceholderCard({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="rounded-lg border border-dashed bg-muted/30 p-5 text-center">
      <div className="mx-auto mb-2 flex h-8 w-8 items-center justify-center rounded-full bg-muted">
        <svg className="h-4 w-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <circle cx="12" cy="12" r="10" />
          <path d="M12 6v6l4 2" />
        </svg>
      </div>
      <p className="text-sm font-medium text-muted-foreground">{title}</p>
      <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
    </div>
  )
}
