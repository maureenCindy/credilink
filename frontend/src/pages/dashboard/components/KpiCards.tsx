import { formatCurrency } from '@/lib/currency'
import { InfoTip } from './InfoTip'
import type { DashboardKpis } from '@/types/dashboard.types'

interface KpiCardsProps {
  kpis: DashboardKpis
  currency: string
}

export function KpiCards({ kpis, currency }: KpiCardsProps) {
  return (
    <div>
      <p className="mb-2.5 text-[10px] font-medium uppercase tracking-widest text-muted-foreground">At a glance</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Overdue amount"
          value={formatCurrency(kpis.overdueAmount, currency)}
          sub={`${kpis.overdueCount} overdue repayment${kpis.overdueCount !== 1 ? 's' : ''}`}
          tag={kpis.overdueCount > 0 ? 'Action required' : 'All clear'}
          variant={kpis.overdueCount > 0 ? 'danger' : 'good'}
        />
        <KpiCard
          label="Due this month"
          value={formatCurrency(kpis.dueThisMonth, currency)}
          sub={`${kpis.dueThisMonthCount} repayment${kpis.dueThisMonthCount !== 1 ? 's' : ''} pending`}
          tag={kpis.dueThisMonth > 0 ? 'Cash needed' : 'None due'}
          variant={kpis.dueThisMonth > 0 ? 'warn' : 'neutral'}
        />
        <KpiCard
          label="Total principal"
          value={formatCurrency(kpis.totalPrincipal, currency)}
          sub={`${kpis.activeLoanCount} loan${kpis.activeLoanCount !== 1 ? 's' : ''} · ${kpis.investorCount} investor${kpis.investorCount !== 1 ? 's' : ''}`}
          tag="Under management"
          variant="neutral"
        />
        <KpiCard
          label="Blended eff. rate"
          value={`${kpis.blendedEffectiveRate.toFixed(2)}%`}
          sub="Weighted by principal"
          tag="Cost of capital"
          variant={kpis.blendedEffectiveRate > 0 ? 'good' : 'neutral'}
        />
      </div>
    </div>
  )
}

function KpiCard({
  label,
  value,
  sub,
  tag,
  variant,
}: {
  label: string
  value: string
  sub: string
  tag: string
  variant: 'danger' | 'warn' | 'good' | 'neutral'
}) {
  const borderColors = {
    danger: 'border-t-red-500',
    warn: 'border-t-amber-500',
    good: 'border-t-emerald-500',
    neutral: 'border-t-primary',
  }
  const valueColors = {
    danger: 'text-red-700 dark:text-red-400',
    warn: 'text-amber-700 dark:text-amber-400',
    good: 'text-emerald-700 dark:text-emerald-400',
    neutral: '',
  }
  const tagStyles = {
    danger: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
    warn: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
    good: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
    neutral: 'bg-muted text-muted-foreground',
  }

  return (
    <div className={`rounded-lg border border-t-[3px] bg-card p-5 ${borderColors[variant]}`}>
      <p className="flex items-center text-xs text-muted-foreground">{label}<InfoTip label={label} /></p>
      <p className={`mt-2 text-2xl font-light tracking-tight ${valueColors[variant]}`}>{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
      <span className={`mt-2 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-medium ${tagStyles[variant]}`}>
        {tag}
      </span>
    </div>
  )
}
