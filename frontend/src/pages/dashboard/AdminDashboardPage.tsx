import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth.store'
import { useAdminDashboard } from '@/hooks/useDashboard'
import { usePlanUsage } from '@/hooks/useTenant'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import GetStartedPage from './GetStartedPage'
import type { AdminDashboard } from '@/types/dashboard.types'

import { DashboardHeader } from './components/DashboardHeader'
import { AlertBanner } from './components/AlertBanner'
import { KpiCards } from './components/KpiCards'
import { PortfolioTimingSection } from './components/PortfolioTimingSection'
import { StatusBreakdown } from './components/StatusBreakdown'
import { InterestModelMix } from './components/InterestModelMix'
import { CashFlowForecast } from './components/CashFlowForecast'
import { MaturingSoonSection } from './components/MaturingSoonSection'
import { OverdueSeveritySection } from './components/OverdueSeveritySection'
import { InvestorConcentration } from './components/InvestorConcentration'
import { CollectionPerformance } from './components/CollectionPerformance'
import { TotalInterestCost } from './components/TotalInterestCost'
import { RenewalCandidates } from './components/RenewalCandidates'
import { PortfolioHealth } from './components/PortfolioHealth'
import { ActivatingMetrics } from './components/ActivatingMetrics'

// ── Main Component ──

export default function AdminDashboardPage() {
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
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">Welcome back, {user?.firstName}.</p>
        </div>
        <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          Failed to load dashboard data. Please try again later.
        </div>
      </div>
    )
  }

  return <DashboardContent dashboard={dashboard} user={user} tenant={tenant} navigate={navigate} />
}

function DashboardContent({
  dashboard,
  user,
  tenant,
  navigate,
}: {
  dashboard: AdminDashboard
  user: any
  tenant: any
  navigate: (path: string) => void
}) {
  const { kpis, cashFlowForecast, statusBreakdown, interestModelMix, overdueSeverity, investorConcentration, maturingSoon, renewalCandidates, totalInterestCost, healthScore, portfolioTiming } = dashboard
  const currency = tenant?.preferredCurrency || 'USD'
  const oldestOverdue = overdueSeverity[0]
  const handleViewOverdue = () => navigate('/loans?status=MATURED')

  return (
    <div className="space-y-6">
      <DashboardHeader
        userName={user?.firstName}
        tenantName={tenant?.name}
        currency={currency}
        healthScore={healthScore}
      />

      <AlertBanner
        kpis={kpis}
        oldestOverdue={oldestOverdue}
        currency={currency}
        onViewOverdue={handleViewOverdue}
      />

      <KpiCards kpis={kpis} currency={currency} />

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

      <PortfolioHealth healthScore={healthScore} />

      <ActivatingMetrics collectionRate={dashboard.collectionRate} totalInterestCost={totalInterestCost} />
    </div>
  )
}
