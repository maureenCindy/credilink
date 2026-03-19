import { formatCurrency } from '@/lib/currency'
import { SectionHeader } from './SectionHeader'
import type { RenewalCandidate } from '@/types/dashboard.types'

interface RenewalCandidatesProps {
  renewalCandidates: RenewalCandidate[]
  currency: string
}

export function RenewalCandidates({ renewalCandidates, currency }: RenewalCandidatesProps) {
  return (
    <div>
      <SectionHeader label="Renewal candidates" />
      <div className="rounded-lg border bg-card p-5">
        <h3 className="mb-3 text-sm font-medium">Loans eligible for renewal</h3>
        {renewalCandidates.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No loans maturing within 60 days</p>
        ) : (
          renewalCandidates.map((c) => (
            <div key={c.loanCode} className="flex items-center gap-3 border-b py-2.5 text-sm last:border-0">
              <span className="min-w-25 font-mono text-xs text-muted-foreground">{c.loanCode}</span>
              <span className="flex-1">{c.investorName}</span>
              <span className="font-mono text-xs font-medium">{formatCurrency(c.principalAmount, currency)}</span>
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                {c.daysToMaturity}d
              </span>
              {c.collectionRate != null ? (
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                  c.collectionRate >= 95
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300'
                    : c.collectionRate >= 80
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
                      : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                }`}>
                  {c.collectionRate.toFixed(0)}%
                </span>
              ) : (
                <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">No data</span>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
