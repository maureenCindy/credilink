import { SectionHeader } from './SectionHeader'
import { DonutChart } from './DonutChart'
import type { CollectionRateMetric } from '@/types/dashboard.types'

interface CollectionPerformanceProps {
  collectionRate: CollectionRateMetric
}

export function CollectionPerformance({ collectionRate }: CollectionPerformanceProps) {
  return (
    <div>
      <SectionHeader label="Collection performance" />
      <div className="rounded-lg border bg-card p-5">
        <h3 className="mb-3 text-sm font-medium">Repayment collection rate</h3>
        {collectionRate.activated && collectionRate.rate != null ? (
          <div className="flex items-center gap-6 py-4">
            <div className="flex justify-center">
              <DonutChart
                segments={[
                  { amount: collectionRate.rate, color: '#2EAE6B' },
                  { amount: 100 - collectionRate.rate, color: '#e5e7eb' },
                ]}
                size={120}
              />
            </div>
            <div>
              <p className="text-3xl font-bold tracking-tight">{collectionRate.rate.toFixed(1)}%</p>
              <p className="mt-1 text-sm text-muted-foreground">of expected payments collected</p>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed bg-muted/30 p-6 text-center">
            <p className="text-sm font-medium text-muted-foreground">Collection rate</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Record and approve first payment to activate collection rate tracking
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
