import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth.store'
import { useAdminDashboard } from '@/hooks/useDashboard'
import { usePlanUsage } from '@/hooks/useTenant'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import GetStartedPage from '@/pages/dashboard/GetStartedPage'
import type { AdminDashboard } from '@/types/dashboard.types'
import type { User, TenantInfo } from '@/types/auth.types'

import { DashboardHeader } from '@/pages/dashboard/components/DashboardHeader'
import { AlertBanner } from '@/pages/dashboard/components/AlertBanner'
import { KpiCards } from '@/pages/dashboard/components/KpiCards'
import { PortfolioTimingSection } from '@/pages/dashboard/components/PortfolioTimingSection'
import { StatusBreakdown } from '@/pages/dashboard/components/StatusBreakdown'
import { InterestModelMix } from '@/pages/dashboard/components/InterestModelMix'
import { CashFlowForecast } from '@/pages/dashboard/components/CashFlowForecast'
import { MaturingSoonSection } from '@/pages/dashboard/components/MaturingSoonSection'
import { OverdueSeveritySection } from '@/pages/dashboard/components/OverdueSeveritySection'
import { InvestorConcentration } from '@/pages/dashboard/components/InvestorConcentration'
import { CollectionPerformance } from '@/pages/dashboard/components/CollectionPerformance'
import { TotalInterestCost } from '@/pages/dashboard/components/TotalInterestCost'
import { RenewalCandidates } from '@/pages/dashboard/components/RenewalCandidates'
import { PortfolioHealth } from '@/pages/dashboard/components/PortfolioHealth'
import { ActivatingMetrics } from '@/pages/dashboard/components/ActivatingMetrics'

export default function AnalyticsPage() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const tenant = useAuthStore((s) => s.tenant)
  const { data: usage, isLoading: usageLoading } = usePlanUsage()
  const { data: dashboard, isLoading, isError } = useAdminDashboard()

  if (isLoading || usageLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  const hasInvestors = (usage?.currentInvestors ?? 0) > 0
  const hasLoans = (usage?.currentLoans ?? 0) > 0
  const hasActiveLoans = (usage?.activeLoans ?? 0) > 0
  if (!hasInvestors || !hasLoans || !hasActiveLoans) {
    return <GetStartedPage hasInvestors={hasInvestors} hasLoans={hasLoans} hasActiveLoans={hasActiveLoans} />
  }

  if (isError || !dashboard) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Analytics</h1>
          <p className="text-muted-foreground">Welcome back, {user?.firstName}.</p>
        </div>
        <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          Failed to load analytics data. Please try again later.
        </div>
      </div>
    )
  }

  return <AnalyticsContent dashboard={dashboard} user={user} tenant={tenant} navigate={navigate} />
}

function AnalyticsContent({
  dashboard,
  user,
  tenant,
  navigate,
}: {
  dashboard: AdminDashboard
  user: User | null
  tenant: TenantInfo | null
  navigate: (path: string) => void
}) {
  const { kpis, cashFlowForecast, statusBreakdown, interestModelMix, overdueSeverity, investorConcentration, maturingSoon, renewalCandidates, totalInterestCost, healthScore, portfolioTiming } = dashboard
  const currency = 'USD' // TODO: derive from tenant settings when available in TenantInfo
  const oldestOverdue = overdueSeverity[0]
  const handleViewOverdue = () => navigate('/loans?status=MATURED')

  return (
    <div className="space-y-6">
      <DashboardHeader
        userName={user?.firstName}
        tenantName={tenant?.name}
        currency={currency}
        healthScore={healthScore}
        title="Portfolio Analytics"
        subtitle={`${tenant?.name ?? 'Portfolio'} performance metrics and insights`}
      />

      <AlertBanner
        kpis={kpis}
        oldestOverdue={oldestOverdue}
        currency={currency}
        onViewOverdue={handleViewOverdue}
      />

      <KpiCards kpis={kpis} currency={currency} />

      <PortfolioHealth healthScore={healthScore} />

      <PortfolioTimingSection portfolioTiming={portfolioTiming} />

      {/* Charts Row */}
      <div className="grid gap-4 md:grid-cols-2">
        <StatusBreakdown
          statusBreakdown={statusBreakdown}
          currency={currency}
          hasOverdue={overdueSeverity.length > 0}
          onViewOverdue={handleViewOverdue}
        />
        <InterestModelMix interestModelMix={interestModelMix} currency={currency} />
      </div>

      <CashFlowForecast cashFlowForecast={cashFlowForecast} currency={currency} />

      {/* Maturing Soon + Overdue Severity */}
      <div className="grid gap-4 md:grid-cols-2">
        <MaturingSoonSection maturingSoon={maturingSoon} currency={currency} />
        <OverdueSeveritySection overdueSeverity={overdueSeverity} currency={currency} />
      </div>

      {/* Investor Concentration + Collection Rate */}
      <div className="grid gap-4 md:grid-cols-2">
        <InvestorConcentration investorConcentration={investorConcentration} currency={currency} />
        <CollectionPerformance collectionRate={dashboard.collectionRate} />
      </div>

      {/* Total Interest Cost + Renewal Candidates */}
      <div className="grid gap-4 md:grid-cols-2">
        <TotalInterestCost totalInterestCost={totalInterestCost} currency={currency} />
        <RenewalCandidates renewalCandidates={renewalCandidates} currency={currency} />
      </div>

      <ActivatingMetrics collectionRate={dashboard.collectionRate} totalInterestCost={totalInterestCost} />
    </div>
  )
}
