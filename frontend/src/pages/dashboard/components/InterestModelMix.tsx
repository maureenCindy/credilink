import { formatCurrency } from '@/lib/currency'
import { SectionHeader } from './SectionHeader'
import { DonutChart } from './DonutChart'
import { INTEREST_MODEL_LABELS, MODEL_COLORS, MODEL_COLOR_LIST } from './dashboard-constants'
import type { ModelSegment } from '@/types/dashboard.types'

interface InterestModelMixProps {
  interestModelMix: ModelSegment[]
  currency: string
}

export function InterestModelMix({ interestModelMix, currency }: InterestModelMixProps) {
  return (
    <div>
      <SectionHeader label="Interest model mix" />
      <div className="rounded-lg border bg-card p-5">
        <div className="mb-3 flex flex-wrap gap-3">
          {interestModelMix.map((m, i) => (
            <span key={m.model} className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: MODEL_COLORS[m.model] || MODEL_COLOR_LIST[i % MODEL_COLOR_LIST.length] }} />
              {INTEREST_MODEL_LABELS[m.model] || m.model} — {m.loanCount} loan{m.loanCount !== 1 ? 's' : ''} — {formatCurrency(m.principalTotal, currency)} ({m.percentage}%)
            </span>
          ))}
        </div>
        <div className="flex justify-center py-2">
          <DonutChart
            segments={interestModelMix.map((m, i) => ({ amount: m.principalTotal, color: MODEL_COLORS[m.model] || MODEL_COLOR_LIST[i % MODEL_COLOR_LIST.length] }))}
            size={160}
          />
        </div>
      </div>
    </div>
  )
}
