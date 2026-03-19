import { SectionHeader } from './SectionHeader'
import { DonutChart } from './DonutChart'
import { InfoTip } from './InfoTip'
import type { HealthScoreMetric } from '@/types/dashboard.types'

interface PortfolioHealthProps {
  healthScore: HealthScoreMetric
}

export function PortfolioHealth({ healthScore }: PortfolioHealthProps) {
  return (
    <div>
      <SectionHeader label="Portfolio health" />
      <div className="rounded-lg border bg-card p-5">
        <div className="flex items-center gap-6">
          <div className="flex justify-center">
            <DonutChart
              segments={[
                { amount: healthScore.score, color: healthScore.score >= 85 ? '#2EAE6B' : healthScore.score >= 70 ? '#F5A623' : '#E85555' },
                { amount: 100 - healthScore.score, color: '#e5e7eb' },
              ]}
              size={120}
            />
          </div>
          <div className="flex-1">
            <p className="text-3xl font-bold tracking-tight">{healthScore.score}<span className="text-lg font-normal text-muted-foreground">/100</span></p>
            <p className={`mt-1 text-sm font-medium ${
              healthScore.score >= 85 ? 'text-emerald-600' : healthScore.score >= 70 ? 'text-amber-600' : 'text-red-600'
            }`}>
              {healthScore.label}
            </p>
            {healthScore.concerns.length > 0 && (
              <ul className="mt-2 space-y-0.5">
                {healthScore.concerns.map((concern, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-xs text-muted-foreground">
                    <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-red-500" />
                    {concern}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <HealthComponent label="Collection rate" value={healthScore.components.collectionRateScore} weight={35} />
          <HealthComponent label="Repayments on track" value={healthScore.components.overdueRepaymentScore} weight={35} />
          <HealthComponent label="Diversification" value={healthScore.components.diversificationScore} weight={15} />
          <HealthComponent label="Task completion" value={healthScore.components.taskCompletionScore} weight={15} />
        </div>
      </div>
    </div>
  )
}

function HealthComponent({ label, value, weight }: { label: string; value: number; weight: number }) {
  const pct = Math.round(value)
  const color = pct >= 85 ? 'text-emerald-600' : pct >= 70 ? 'text-amber-600' : 'text-red-600'
  const barColor = pct >= 85 ? 'bg-emerald-500' : pct >= 70 ? 'bg-amber-500' : 'bg-red-500'

  return (
    <div className="rounded-lg bg-muted/50 p-3">
      <p className="flex items-center text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{label}<InfoTip label={label} /></p>
      <p className={`mt-1 text-lg font-medium ${color}`}>{pct}%</p>
      <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-muted">
        <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1 text-[10px] text-muted-foreground">{weight}% weight</p>
    </div>
  )
}
