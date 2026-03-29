import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth.store'
import { useAdminDashboard } from '@/hooks/useDashboard'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { cn } from '@/lib/utils'
import { BarChart3, Wallet, PieChart, DollarSign } from 'lucide-react'
import type { AdminDashboard } from '@/types/dashboard.types'

import { DashboardHeader } from '@/pages/dashboard/components/DashboardHeader'
import { AlertBanner } from '@/pages/dashboard/components/AlertBanner'
import { KpiCards } from '@/pages/dashboard/components/KpiCards'
import { PortfolioTimingSection } from '@/pages/dashboard/components/PortfolioTimingSection'
import { StatusBreakdown } from '@/pages/dashboard/components/StatusBreakdown'
import { CashFlowForecast } from '@/pages/dashboard/components/CashFlowForecast'
import { MaturingSoonSection } from '@/pages/dashboard/components/MaturingSoonSection'
import { OverdueSeveritySection } from '@/pages/dashboard/components/OverdueSeveritySection'
import { InvestorConcentration } from '@/pages/dashboard/components/InvestorConcentration'
import { CollectionPerformance } from '@/pages/dashboard/components/CollectionPerformance'
import { TotalInterestCost } from '@/pages/dashboard/components/TotalInterestCost'
import { PortfolioHealth } from '@/pages/dashboard/components/PortfolioHealth'
import { ActivatingMetrics } from '@/pages/dashboard/components/ActivatingMetrics'

type AnalyticsGroup = 'overview' | 'repayments' | 'portfolio' | 'financial'

const GROUPS: { key: AnalyticsGroup; label: string; icon: typeof BarChart3; desc: string }[] = [
  { key: 'overview', label: 'Overview', icon: BarChart3, desc: 'Health score and key metrics' },
  { key: 'repayments', label: 'Repayments', icon: Wallet, desc: 'Collection and overdue tracking' },
  { key: 'portfolio', label: 'Portfolio', icon: PieChart, desc: 'Composition and concentration' },
  { key: 'financial', label: 'Financial', icon: DollarSign, desc: 'Cash flow and interest costs' },
]

export default function AnalyticsPage() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const tenant = useAuthStore((s) => s.tenant)
  const { data: dashboard, isLoading, isError } = useAdminDashboard()
  const [activeGroup, setActiveGroup] = useState<AnalyticsGroup>('overview')

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  if (isError || !dashboard) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Analytics</h1>
          <p className="text-sm text-muted-foreground">Portfolio performance metrics and insights</p>
        </div>
        <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          Failed to load analytics data. Please try again later.
        </div>
      </div>
    )
  }

  const { kpis, cashFlowForecast, statusBreakdown, overdueSeverity, investorConcentration, maturingSoon, totalInterestCost, healthScore, portfolioTiming } = dashboard
  const currency = tenant?.subscriptionTier ? 'USD' : 'USD' // TODO: derive from portfolio Localization settings
  const oldestOverdue = overdueSeverity[0]
  const handleViewOverdue = () => navigate('/loans?status=MATURED')

  return (
    <div className="space-y-4 lg:space-y-0 lg:flex lg:gap-6">
      {/* Sub-navigation sidebar */}
      <div className="shrink-0 lg:w-52">
        <h1 className="text-lg font-bold tracking-tight">Analytics</h1>
        <p className="mb-4 text-xs text-muted-foreground">Portfolio insights</p>

        {/* Mobile: horizontal pills */}
        <div className="flex gap-1.5 overflow-x-auto pb-2 lg:hidden">
          {GROUPS.map((g) => (
            <button
              key={g.key}
              onClick={() => setActiveGroup(g.key)}
              className={cn(
                'flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[13px] transition-colors',
                activeGroup === g.key
                  ? 'bg-primary/10 font-medium text-primary'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              <g.icon className="h-3.5 w-3.5" />
              {g.label}
            </button>
          ))}
        </div>

        {/* Desktop: vertical sidebar with metric previews */}
        <nav className="hidden lg:block space-y-1">
          {GROUPS.map((g) => {
            const preview = getGroupPreview(g.key, dashboard, currency)
            return (
              <button
                key={g.key}
                onClick={() => setActiveGroup(g.key)}
                className={cn(
                  'flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors',
                  activeGroup === g.key
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
              >
                <g.icon className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[13px] font-medium">{g.label}</p>
                  {preview && (
                    <p className="mt-0.5 text-[11px] text-muted-foreground truncate">{preview}</p>
                  )}
                </div>
              </button>
            )
          })}
        </nav>
      </div>

      {/* Content */}
      <div className="min-w-0 flex-1 space-y-6">
        {activeGroup === 'overview' && (
          <>
            <DashboardHeader
              userName={user?.firstName}
              tenantName={tenant?.name}
              currency={currency}
              healthScore={healthScore}
              title="Portfolio Overview"
              subtitle="Health score and key performance metrics"
            />

            <AlertBanner
              kpis={kpis}
              oldestOverdue={oldestOverdue}
              currency={currency}
              onViewOverdue={handleViewOverdue}
            />

            <KpiCards kpis={kpis} currency={currency} />

            <PortfolioHealth healthScore={healthScore} />

            <StatusBreakdown
              statusBreakdown={statusBreakdown}
              currency={currency}
              hasOverdue={overdueSeverity.length > 0}
              onViewOverdue={handleViewOverdue}
            />
          </>
        )}

        {activeGroup === 'repayments' && (
          <>
            <div>
              <h2 className="text-lg font-semibold">Repayments</h2>
              <p className="text-sm text-muted-foreground">Track collection performance and overdue loans</p>
            </div>

            {dashboard.collectionRate && (
              <CollectionPerformance collectionRate={dashboard.collectionRate} />
            )}

            <div className="grid gap-4 md:grid-cols-2">
              {overdueSeverity?.length > 0 && (
                <OverdueSeveritySection overdueSeverity={overdueSeverity} currency={currency} />
              )}
              {maturingSoon?.length > 0 && (
                <MaturingSoonSection maturingSoon={maturingSoon} currency={currency} />
              )}
            </div>

            {(dashboard.collectionRate || totalInterestCost) && (
              <ActivatingMetrics collectionRate={dashboard.collectionRate} totalInterestCost={totalInterestCost} />
            )}
          </>
        )}

        {activeGroup === 'portfolio' && (
          <>
            <div>
              <h2 className="text-lg font-semibold">Portfolio Composition</h2>
              <p className="text-sm text-muted-foreground">How your portfolio is structured and where risk is concentrated</p>
            </div>

            {investorConcentration?.length > 0 && (
              <InvestorConcentration investorConcentration={investorConcentration} currency={currency} />
            )}

            {portfolioTiming && (
              <PortfolioTimingSection portfolioTiming={portfolioTiming} />
            )}

            {statusBreakdown && (
              <StatusBreakdown
                statusBreakdown={statusBreakdown}
                currency={currency}
                hasOverdue={overdueSeverity?.length > 0}
                onViewOverdue={handleViewOverdue}
              />
            )}

            {!investorConcentration?.length && !portfolioTiming && !statusBreakdown && (
              <p className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">
                No portfolio data available yet. Add loans and lenders to see composition insights.
              </p>
            )}
          </>
        )}

        {activeGroup === 'financial' && (
          <>
            <div>
              <h2 className="text-lg font-semibold">Financial</h2>
              <p className="text-sm text-muted-foreground">Cash flow projections and interest cost analysis</p>
            </div>

            {cashFlowForecast && (
              <CashFlowForecast cashFlowForecast={cashFlowForecast} currency={currency} />
            )}

            {totalInterestCost && (
              <TotalInterestCost totalInterestCost={totalInterestCost} currency={currency} />
            )}

            {kpis && <KpiCards kpis={kpis} currency={currency} />}
          </>
        )}
      </div>
    </div>
  )
}

/** Returns a 1-line metric preview for the sidebar label */
function getGroupPreview(group: AnalyticsGroup, d: AdminDashboard, _currency: string): string | null {
  try {
    switch (group) {
      case 'overview':
        return d.healthScore?.score != null ? `Health: ${d.healthScore.score}/100` : null
      case 'repayments':
        return d.collectionRate?.rate != null ? `${d.collectionRate.rate}% collected` : null
      case 'portfolio':
        return d.investorConcentration?.length ? `${d.investorConcentration.length} lender${d.investorConcentration.length !== 1 ? 's' : ''}` : null
      case 'financial':
        return d.totalInterestCost?.totalInterest != null ? `Interest: $${Math.round(d.totalInterestCost.totalInterest).toLocaleString()}` : null
      default:
        return null
    }
  } catch {
    return null
  }
}
