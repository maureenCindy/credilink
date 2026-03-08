import { useTenantInfo } from '@/hooks/useTenant'
import { PageHeader } from '@/components/common/PageHeader'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'

export default function TenantSettingsPage() {
  const { data: tenant, isLoading, isError } = useTenantInfo()

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  if (isError || !tenant) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Organization Settings"
          description="Manage your organization details"
        />
        <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          Failed to load organization settings.
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organization Settings"
        description="Manage your organization details"
      />

      <div className="rounded-lg border bg-card">
        <div className="divide-y">
          <div className="px-6 py-4">
            <label className="text-sm font-medium text-muted-foreground">
              Organization Name
            </label>
            <p className="mt-1 text-sm">{tenant.name}</p>
          </div>
          <div className="px-6 py-4">
            <label className="text-sm font-medium text-muted-foreground">
              Slug
            </label>
            <p className="mt-1 text-sm font-mono">{tenant.slug}</p>
          </div>
          <div className="px-6 py-4">
            <label className="text-sm font-medium text-muted-foreground">
              Subscription Tier
            </label>
            <p className="mt-1">
              <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-800">
                {tenant.subscriptionTier}
              </span>
            </p>
          </div>
          <div className="px-6 py-4">
            <label className="text-sm font-medium text-muted-foreground">
              Status
            </label>
            <p className="mt-1">
              <span className="inline-flex items-center rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800">
                {tenant.status}
              </span>
            </p>
          </div>
          <div className="px-6 py-4">
            <label className="text-sm font-medium text-muted-foreground">
              Created
            </label>
            <p className="mt-1 text-sm">{tenant.createdAt}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
