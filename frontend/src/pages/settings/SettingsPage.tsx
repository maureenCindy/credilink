import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { useSearchParams } from 'react-router-dom'
import { useTenantInfo } from '@/hooks/useTenant'
import { cn } from '@/lib/utils'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { StatusPill } from './settings-components'
import { IdentityTab } from './tabs/IdentityTab'
import { PreferencesTab } from './tabs/PreferencesTab'
import { BrandingTab } from './tabs/BrandingTab'
import { LoanAgreementTab } from './tabs/LoanAgreementTab'
import { StaffGroupsTab } from './tabs/StaffGroupsTab'
import { StaffTab } from './tabs/StaffTab'
import { BillingTab } from './tabs/BillingTab'
import { PlanUsageTab } from './tabs/PlanUsageTab'
import CommsConfigTab from './CommsConfigTab'

const ALL_TABS = ['My Workspace', 'Email & SMS', 'Billing', 'Plan Usage'] as const
type Tab = (typeof ALL_TABS)[number]

export default function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab') as Tab | null
  const [activeTab, setActiveTab] = useState<Tab>(
    tabParam && ALL_TABS.includes(tabParam as Tab) ? tabParam as Tab : 'My Workspace'
  )
  const { data: tenant } = useTenantInfo()

  // Handle URL params for checkout callbacks
  useEffect(() => {
    const checkout = searchParams.get('checkout')
    const cancelled = searchParams.get('cancelled')
    const failed = searchParams.get('failed')

    if (checkout === 'success') {
      toast.success('Payment processing! Your plan will be upgraded shortly.')
      setSearchParams({ tab: 'Billing' }, { replace: true })
    } else if (cancelled === 'true') {
      toast.info('Payment was cancelled.')
      setSearchParams({ tab: 'Billing' }, { replace: true })
    } else if (failed === 'true') {
      toast.error('Payment failed. Please try again.')
      setSearchParams({ tab: 'Billing' }, { replace: true })
    }
  }, [])

  // Sync tab from URL param
  useEffect(() => {
    if (tabParam && ALL_TABS.includes(tabParam as Tab) && tabParam !== activeTab) {
      setActiveTab(tabParam as Tab)
    }
  }, [tabParam])

  return (
    <div className="w-full space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage your workspace and billing.
        </p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 overflow-x-auto border-b">
        {ALL_TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              'flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors',
              activeTab === tab
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            {tab}
            {tab === 'My Workspace' && tenant && <StatusPill status={tenant.status} />}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === 'My Workspace' && <MyWorkspaceTab />}
      {activeTab === 'Email & SMS' && <CommsConfigTab />}
      {activeTab === 'Billing' && <BillingTab />}
      {activeTab === 'Plan Usage' && <PlanUsageTab />}
    </div>
  )
}

/* ─── My Workspace Tab ─── */
const WORKSPACE_TABS = ['Identity', 'Preferences', 'Branding', 'Loan Agreement', 'Staff Groups', 'Staff'] as const
type WorkspaceSubTab = (typeof WORKSPACE_TABS)[number]

function MyWorkspaceTab() {
  const { data: tenant, isLoading } = useTenantInfo()
  const [subTab, setSubTab] = useState<WorkspaceSubTab>('Identity')

  if (isLoading) {
    return <div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div>
  }

  if (!tenant) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
        Failed to load workspace data.
      </div>
    )
  }

  return (
    <div className="flex flex-col md:flex-row md:gap-6">
      {/* Sub-tabs — horizontal scroll on mobile, vertical sidebar on md+ */}
      <div className="flex gap-1 overflow-x-auto border-b pb-2 md:w-40 md:shrink-0 md:flex-col md:gap-1 md:overflow-x-visible md:border-b-0 md:border-r md:pb-0 md:pr-4">
        {WORKSPACE_TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setSubTab(tab)}
            className={cn(
              'whitespace-nowrap rounded-md px-3 py-2 text-left text-sm font-medium transition-colors',
              subTab === tab
                ? 'bg-accent text-foreground'
                : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground'
            )}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Sub-tab content */}
      <div className="mt-4 min-w-0 flex-1 overflow-hidden space-y-6 md:mt-0">
        {subTab === 'Identity' && <IdentityTab tenant={tenant} />}
        {subTab === 'Preferences' && <PreferencesTab tenant={tenant} />}
        {subTab === 'Branding' && <BrandingTab tenant={tenant} />}
        {subTab === 'Loan Agreement' && <LoanAgreementTab tenant={tenant} />}
        {subTab === 'Staff Groups' && <StaffGroupsTab />}
        {subTab === 'Staff' && <StaffTab />}
      </div>
    </div>
  )
}
