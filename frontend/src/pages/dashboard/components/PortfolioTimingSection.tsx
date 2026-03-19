import { SectionHeader } from './SectionHeader'
import type { PortfolioTimingMetric } from '@/types/dashboard.types'

interface PortfolioTimingSectionProps {
  portfolioTiming: PortfolioTimingMetric
}

export function PortfolioTimingSection({ portfolioTiming }: PortfolioTimingSectionProps) {
  if (portfolioTiming.activeLoanCount <= 0) return null

  return (
    <div>
      <SectionHeader label="Portfolio timing" />
      <div className="rounded-lg border bg-card p-5">
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Wtd avg days run</p>
            <p className="mt-1 text-2xl font-light tracking-tight">{portfolioTiming.weightedAvgDaysRun}<span className="ml-1 text-sm font-normal text-muted-foreground">days</span></p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">How seasoned the book is</p>
          </div>
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Wtd avg days to maturity</p>
            <p className={`mt-1 text-2xl font-light tracking-tight ${portfolioTiming.weightedAvgDaysToMaturity < 0 ? 'text-red-600 dark:text-red-400' : ''}`}>
              {portfolioTiming.weightedAvgDaysToMaturity}<span className="ml-1 text-sm font-normal text-muted-foreground">days</span>
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {portfolioTiming.weightedAvgDaysToMaturity < 0 ? 'Portfolio is past average maturity' : 'Average runway remaining'}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Oldest disbursement</p>
            <p className="mt-1 font-mono text-sm font-medium">
              {portfolioTiming.oldestDisbursement
                ? new Date(portfolioTiming.oldestDisbursement).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                : '—'}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Nearest maturity</p>
            <p className="mt-1 font-mono text-sm font-medium">
              {portfolioTiming.nearestMaturity
                ? new Date(portfolioTiming.nearestMaturity).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                : '—'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
