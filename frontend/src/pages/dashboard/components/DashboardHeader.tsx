import type { HealthScoreMetric } from '@/types/dashboard.types'

interface DashboardHeaderProps {
  userName: string | undefined
  tenantName: string | undefined
  currency: string
  healthScore: HealthScoreMetric
  title?: string
  subtitle?: string
}

export function DashboardHeader({ userName, tenantName, currency, healthScore, title, subtitle }: DashboardHeaderProps) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title ?? 'Dashboard'}</h1>
        <p className="text-muted-foreground">
          {subtitle ?? `Welcome back, ${userName}. Here's your ${tenantName} overview.`}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <span className="rounded-full border bg-muted px-3 py-1 font-mono text-xs text-muted-foreground">
          {currency}
        </span>
        <div className="flex items-center gap-2 rounded-full border bg-muted px-3 py-1.5">
          <span className="text-xs text-muted-foreground">Health</span>
          <span className={`font-mono text-lg font-medium ${
            healthScore.score >= 85 ? 'text-emerald-600' : healthScore.score >= 70 ? 'text-amber-600' : 'text-red-600'
          }`}>
            {healthScore.score}
          </span>
          <span className="text-xs text-muted-foreground">/100</span>
        </div>
      </div>
    </div>
  )
}
