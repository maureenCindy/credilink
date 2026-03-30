import { usePlanUsage } from '@/hooks/useTenant'
import { cn } from '@/lib/utils'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { Users, Landmark, FileText, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'

const UNLIMITED_THRESHOLD = 100_000
const isUnlimited = (max: number) => max < 0 || max >= UNLIMITED_THRESHOLD

function getColor(pct: number): { stroke: string; text: string; bg: string } {
  if (pct >= 100) return { stroke: 'stroke-red-500', text: 'text-red-600 dark:text-red-400', bg: 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900' }
  if (pct >= 80) return { stroke: 'stroke-amber-500', text: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900' }
  return { stroke: 'stroke-emerald-500', text: 'text-emerald-600 dark:text-emerald-400', bg: 'border-border bg-card' }
}

interface UsageResource {
  label: string
  current: number
  max: number
  icon: React.ComponentType<{ className?: string }>
  sublabel?: string
}

export function PlanUsageTab() {
  const { data: usage, isLoading, isError } = usePlanUsage()

  if (isLoading) {
    return <div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div>
  }

  if (isError || !usage) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
        Failed to load usage data.
      </div>
    )
  }

  const resources: UsageResource[] = [
    { label: 'Lenders', current: usage.currentLenders, max: usage.maxLenders, icon: Users },
    { label: 'Loans', current: usage.currentLoans, max: usage.maxLoans, icon: Landmark, sublabel: `${usage.activeLoans} active` },
    { label: 'Team Members', current: usage.currentUsers, max: usage.maxUsers, icon: FileText },
  ]

  const anyAtLimit = resources.some((r) => !isUnlimited(r.max) && r.current >= r.max)
  const tierLabel = usage.tier?.charAt(0) + (usage.tier?.slice(1).toLowerCase() ?? '')

  return (
    <div className="space-y-6">
      {/* Plan badge */}
      <div className="flex items-center justify-between rounded-xl border bg-card px-6 py-4">
        <div>
          <p className="text-sm text-muted-foreground">Current Plan</p>
          <p className="mt-0.5 text-xl font-bold">{tierLabel}</p>
        </div>
        {usage.tier !== 'MAX' && (
          <Link
            to="/settings?tab=Billing"
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            <Zap className="h-3.5 w-3.5" />
            Upgrade
          </Link>
        )}
      </div>

      {/* Usage cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {resources.map((r) => {
          const unlimited = isUnlimited(r.max)
          const pct = unlimited ? 0 : r.max > 0 ? Math.min((r.current / r.max) * 100, 100) : 0
          const color = unlimited
            ? { stroke: 'stroke-emerald-500', text: 'text-emerald-600 dark:text-emerald-400', bg: 'border-border bg-card' }
            : getColor(pct)

          return (
            <div key={r.label} className={cn('rounded-xl border p-6 transition-all', color.bg)}>
              <div className="flex items-center gap-2 mb-4">
                <r.icon className="h-4 w-4 text-muted-foreground" />
                <p className="text-sm font-medium">{r.label}</p>
              </div>

              {/* Radial progress */}
              <div className="flex justify-center mb-4">
                <div className="relative h-28 w-28">
                  <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
                    {/* Background ring */}
                    <circle
                      cx="50" cy="50" r="42"
                      fill="none"
                      strokeWidth="8"
                      className="stroke-muted"
                    />
                    {/* Progress ring */}
                    <circle
                      cx="50" cy="50" r="42"
                      fill="none"
                      strokeWidth="8"
                      strokeLinecap="round"
                      className={color.stroke}
                      strokeDasharray={`${2 * Math.PI * 42}`}
                      strokeDashoffset={`${2 * Math.PI * 42 * (1 - (unlimited ? 1 : pct / 100))}`}
                      style={{ transition: 'stroke-dashoffset 0.6s ease' }}
                    />
                  </svg>
                  {/* Center text */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    {unlimited ? (
                      <span className={cn('text-2xl font-bold', color.text)}>∞</span>
                    ) : (
                      <>
                        <span className={cn('text-2xl font-bold leading-none', color.text)}>{Math.round(pct)}%</span>
                        <span className="text-[10px] text-muted-foreground mt-0.5">used</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Count */}
              <div className="text-center">
                <p className="text-sm font-semibold">
                  {r.current.toLocaleString()}
                  <span className="font-normal text-muted-foreground">
                    {unlimited ? ' / Unlimited' : ` / ${r.max.toLocaleString()}`}
                  </span>
                </p>
                {r.sublabel && (
                  <p className="mt-0.5 text-xs text-muted-foreground">{r.sublabel}</p>
                )}
              </div>

              {/* At-limit warning */}
              {!unlimited && pct >= 100 && (
                <p className="mt-3 text-center text-[11px] font-medium text-red-600 dark:text-red-400">
                  Limit reached
                </p>
              )}
              {!unlimited && pct >= 80 && pct < 100 && (
                <p className="mt-3 text-center text-[11px] font-medium text-amber-600 dark:text-amber-400">
                  Nearing limit
                </p>
              )}
            </div>
          )
        })}
      </div>

      {/* Upgrade nudge */}
      {anyAtLimit && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30 px-6 py-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                You've reached one or more plan limits
              </p>
              <p className="mt-0.5 text-xs text-amber-700 dark:text-amber-300">
                Upgrade your plan to continue adding lenders, loans, or team members.
              </p>
            </div>
            <Link
              to="/settings?tab=Billing"
              className="shrink-0 inline-flex items-center gap-1.5 rounded-md bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 transition-colors"
            >
              <Zap className="h-3.5 w-3.5" />
              Upgrade
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
