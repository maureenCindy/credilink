import { useState, useEffect, useCallback } from 'react'
import { toast } from 'sonner'
import { useSearchParams } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth.store'
import { usePlanUsage, useTenantInfo } from '@/hooks/useTenant'
import { useBillingPlans, useBillingTransactions, useCreateCheckout } from '@/hooks/useBilling'
import { usersApi } from '@/api/users.api'
import { staffGroupsApi } from '@/api/staff-groups.api'
import { tenantApi } from '@/api/tenant.api'
import { queryKeys } from '@/lib/query-keys'
import { useQueryClient } from '@tanstack/react-query'
import { ROLE_LABELS } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import type { StaffGroup } from '@/types/staff-group.types'
import type { SubscriptionPlanDetail } from '@/types/billing.types'
import { SearchInput } from '@/components/common/SearchInput'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import StaffGroupEditor from './StaffGroupEditor'
import CommsConfigTab from './CommsConfigTab'
import {
  Pencil, X, Eye, Trash2, UsersRound, Plus, Filter,
  DollarSign, Bell, Calendar, Hash, FileText, UserPlus, UserMinus,
  Upload, Download, CheckCircle2, AlertTriangle, ShieldOff, ShieldCheck, Palette,
  Zap, Check, CreditCard, Crown, Loader2,
} from 'lucide-react'

/** After tenant update, sync the auth store's tenant summary so sidebar etc. reflect changes */
function syncAuthStoreTenant() {
  const { accessToken, user, tenant } = useAuthStore.getState()
  if (!accessToken || !user || !tenant) return
  // Re-fetch fresh tenant data and update auth store name
  tenantApi.getCurrent().then((res) => {
    const t = res.data.data
    useAuthStore.getState().setAuth(accessToken, user, { ...tenant, name: t.name, slug: t.slug })
  }).catch(() => {})
}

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
        {subTab === 'Identity' && <WorkspaceGeneralContent tenant={tenant} />}
        {subTab === 'Preferences' && <WorkspacePreferencesContent tenant={tenant} />}
        {subTab === 'Branding' && <WorkspaceBrandingContent tenant={tenant} />}
        {subTab === 'Loan Agreement' && <WorkspaceLoanAgreementContent tenant={tenant} />}
        {subTab === 'Staff Groups' && <WorkspaceStaffGroupsContent />}
        {subTab === 'Staff' && <WorkspaceStaffContent />}
      </div>
    </div>
  )
}

function WorkspaceGeneralContent({ tenant }: { tenant: import('@/types/tenant.types').Tenant }) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ name: tenant.name, slug: tenant.slug, country: tenant.country ?? '', timezone: tenant.timezone ?? '' })

  const handleSave = async () => {
    setSaving(true)
    try {
      await tenantApi.update({ name: form.name, slug: form.slug, country: form.country || undefined, timezone: form.timezone || undefined })
      queryClient.invalidateQueries({ queryKey: queryKeys.tenant.current })
      syncAuthStoreTenant()
      toast.success('Identity updated')
      setEditing(false)
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update')
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = () => {
    setForm({ name: tenant.name, slug: tenant.slug, country: tenant.country ?? '', timezone: tenant.timezone ?? '' })
    setEditing(false)
  }

  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="mb-4 flex justify-end">
        {!editing ? (
          <button onClick={() => setEditing(true)} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Edit identity">
            <Pencil className="h-4 w-4" />
          </button>
        ) : (
          <button onClick={handleCancel} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Cancel">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {!editing ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <FieldDisplay label="Name" value={tenant.name} />
          </div>
          <div className="mt-4">
            <FieldDisplay label="Tagline" value={tenant.slug} />
          </div>
          <div className="mt-6">
            <h3 className="text-sm font-semibold">Location</h3>
            <hr className="mt-2 border-border" />
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <FieldDisplay label="Country" value={tenant.country ?? 'Not set'} />
            <FieldDisplay label="Timezone" value={tenant.timezone ?? 'Not set'} />
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <FormField label="Name" value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} />
          <FormField label="Tagline" value={form.slug} onChange={(v) => setForm((f) => ({ ...f, slug: v }))} />
          <div className="mt-2">
            <h3 className="text-sm font-semibold">Location</h3>
            <hr className="mt-2 border-border" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Country" value={form.country} onChange={(v) => setForm((f) => ({ ...f, country: v }))} />
            <FormField label="Timezone" value={form.timezone} onChange={(v) => setForm((f) => ({ ...f, timezone: v }))} />
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={handleSave} disabled={saving} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
              {saving ? 'Saving...' : 'Save changes'}
            </button>
            <button onClick={handleCancel} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}

function WorkspacePreferencesContent({ tenant }: { tenant: import('@/types/tenant.types').Tenant }) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    preferredCurrency: tenant.currency ?? '',
    notificationChannel: (() => {
      const ch = tenant.notificationChannel ?? ''
      if (ch === 'both' || ch === 'sms_email') return 'email,sms'
      return ch
    })(),
    dateFormat: tenant.dateFormat ?? '',
    numberFormat: tenant.numberFormat ?? '',
  })

  const handleSave = async () => {
    setSaving(true)
    try {
      await tenantApi.update({
        preferredCurrency: form.preferredCurrency || undefined,
        notificationChannel: form.notificationChannel || undefined,
        dateFormat: form.dateFormat || undefined,
        numberFormat: form.numberFormat || undefined,
      })
      queryClient.invalidateQueries({ queryKey: queryKeys.tenant.current })
      syncAuthStoreTenant()
      toast.success('Preferences updated')
      setEditing(false)
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update')
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = () => {
    const ch = tenant.notificationChannel ?? ''
    setForm({
      preferredCurrency: tenant.currency ?? '',
      notificationChannel: (ch === 'both' || ch === 'sms_email') ? 'email,sms' : ch,
      dateFormat: tenant.dateFormat ?? '',
      numberFormat: tenant.numberFormat ?? '',
    })
    setEditing(false)
  }

  const currencies = tenant.currency ? [tenant.currency] : []
  const CHANNEL_LABELS: Record<string, string> = { email: 'Email', sms: 'SMS', whatsapp: 'WhatsApp' }
  const channels: string[] = (() => {
    const ch = tenant.notificationChannel
    if (!ch) return []
    // Normalise legacy values
    if (ch === 'both' || ch === 'sms_email') return ['Email', 'SMS']
    return ch.split(',').map((c) => CHANNEL_LABELS[c.trim()] ?? c.trim()).filter(Boolean)
  })()

  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="mb-4 flex justify-end">
        {!editing ? (
          <button onClick={() => setEditing(true)} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Edit preferences">
            <Pencil className="h-4 w-4" />
          </button>
        ) : (
          <button onClick={handleCancel} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Cancel">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {!editing ? (
        <>
          <h3 className="text-sm font-semibold">Supported Currencies</h3>
          <hr className="mt-2 mb-3 border-border" />
          {currencies.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {currencies.map((c) => (
                <span key={c} className="inline-flex items-center gap-1.5 rounded-md border bg-muted/50 px-3 py-1.5 text-sm font-medium">
                  <DollarSign className="h-3.5 w-3.5 text-muted-foreground" />
                  {c}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No currencies configured</p>
          )}

          <h3 className="mt-6 text-sm font-semibold">Notification Channels</h3>
          <hr className="mt-2 mb-3 border-border" />
          {channels.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {channels.map((ch) => (
                <span key={ch} className="inline-flex items-center gap-1.5 rounded-md border bg-muted/50 px-3 py-1.5 text-sm font-medium">
                  <Bell className="h-3.5 w-3.5 text-muted-foreground" />
                  {ch}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No notification channels configured</p>
          )}

          <h3 className="mt-6 text-sm font-semibold">Formatting</h3>
          <hr className="mt-2 mb-3 border-border" />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted">
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </div>
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">Date Format</p>
                <p className="mt-0.5 text-sm font-medium">{tenant.dateFormat ?? 'Not set'}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted">
                <Hash className="h-4 w-4 text-muted-foreground" />
              </div>
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">Number Format</p>
                <p className="mt-0.5 text-sm font-medium">{tenant.numberFormat ?? 'Not set'}</p>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <h3 className="text-sm font-semibold">Supported Currencies</h3>
          <hr className="mb-1 border-border" />
          <FormField label="Currency Code" value={form.preferredCurrency} onChange={(v) => setForm((f) => ({ ...f, preferredCurrency: v }))} placeholder="e.g. USD" />

          <h3 className="mt-2 text-sm font-semibold">Notification Channels</h3>
          <hr className="mb-1 border-border" />
          <div className="space-y-2">
            {[
              { value: 'email', label: 'Email' },
              { value: 'sms', label: 'SMS' },
            ].map((opt) => {
              const selected = form.notificationChannel.split(',').map((s) => s.trim()).filter(Boolean)
              const isChecked = selected.includes(opt.value)
              return (
                <label key={opt.value} className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => {
                      const next = isChecked ? selected.filter((v) => v !== opt.value) : [...selected, opt.value]
                      setForm((f) => ({ ...f, notificationChannel: next.join(',') }))
                    }}
                    className="h-4 w-4 border-input rounded"
                  />
                  <span className="text-sm">{opt.label}</span>
                </label>
              )
            })}
          </div>

          <h3 className="mt-2 text-sm font-semibold">Formatting</h3>
          <hr className="mb-1 border-border" />
          <div className="space-y-3">
            <div>
              <p className="mb-2 text-sm text-muted-foreground">Date Format</p>
              <div className="space-y-2">
                {['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'].map((fmt) => (
                  <label key={fmt} className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="radio"
                      name="dateFormat"
                      checked={form.dateFormat === fmt}
                      onChange={() => setForm((f) => ({ ...f, dateFormat: fmt }))}
                      className="h-4 w-4 border-input"
                    />
                    <span className="text-sm">{fmt}</span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-sm text-muted-foreground">Number Format</p>
              <div className="space-y-2">
                {['1,234.56 (comma thousands)', '1.234,56 (dot thousands)', '1 234.56 (space thousands)'].map((fmt) => (
                  <label key={fmt} className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="radio"
                      name="numberFormat"
                      checked={form.numberFormat === fmt}
                      onChange={() => setForm((f) => ({ ...f, numberFormat: fmt }))}
                      className="h-4 w-4 border-input"
                    />
                    <span className="text-sm">{fmt}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button onClick={handleSave} disabled={saving} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
              {saving ? 'Saving...' : 'Save changes'}
            </button>
            <button onClick={handleCancel} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}

const BRAND_COLORS = [
  { color: '#18181b', label: 'Default' },
  { color: '#1d4ed8', label: 'Blue' },
  { color: '#059669', label: 'Green' },
  { color: '#7c3aed', label: 'Purple' },
  { color: '#dc2626', label: 'Red' },
  { color: '#d97706', label: 'Amber' },
  { color: '#0891b2', label: 'Teal' },
  { color: '#be185d', label: 'Pink' },
]

function WorkspaceBrandingContent({ tenant }: { tenant: import('@/types/tenant.types').Tenant }) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    brandColor: tenant.brandColor ?? '#18181b',
    logoUrl: tenant.logoUrl ?? '',
  })

  const handleSave = async () => {
    setSaving(true)
    try {
      await tenantApi.update({ brandColor: form.brandColor, logoUrl: form.logoUrl || undefined })
      queryClient.invalidateQueries({ queryKey: queryKeys.tenant.current })
      toast.success('Branding updated')
      setEditing(false)
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update')
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = () => {
    setForm({ brandColor: tenant.brandColor ?? '#18181b', logoUrl: tenant.logoUrl ?? '' })
    setEditing(false)
  }

  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Palette className="h-4 w-4 text-muted-foreground" /> Brand Appearance
        </div>
        {!editing ? (
          <button onClick={() => setEditing(true)} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Edit branding">
            <Pencil className="h-4 w-4" />
          </button>
        ) : (
          <button onClick={handleCancel} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Cancel">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <p className="mb-6 text-sm text-muted-foreground">
        Customise the look of emails and documents sent to your investors.
      </p>

      {!editing ? (
        <>
          <h3 className="text-sm font-semibold">Brand Colour</h3>
          <hr className="mt-2 mb-3 border-border" />
          <div className="flex items-center gap-3">
            <div
              className="h-8 w-8 rounded-md border"
              style={{ backgroundColor: tenant.brandColor ?? '#18181b' }}
            />
            <span className="text-sm font-medium font-mono">{tenant.brandColor ?? '#18181b'}</span>
          </div>

          <h3 className="mt-6 text-sm font-semibold">Logo</h3>
          <hr className="mt-2 mb-3 border-border" />
          {tenant.logoUrl ? (
            <div className="flex items-center gap-4">
              <img src={tenant.logoUrl} alt="Logo" style={{ maxHeight: 40, maxWidth: 200 }} />
              <span className="text-xs text-muted-foreground truncate max-w-xs">{tenant.logoUrl}</span>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No logo configured</p>
          )}

          <h3 className="mt-6 text-sm font-semibold">Preview</h3>
          <hr className="mt-2 mb-3 border-border" />
          <div className="overflow-hidden rounded-md border" style={{ maxWidth: 400 }}>
            <div style={{ backgroundColor: tenant.brandColor ?? '#18181b', padding: '12px 20px' }}>
              {tenant.logoUrl && <img src={tenant.logoUrl} alt="" style={{ maxHeight: 28, marginBottom: 6 }} />}
              <p className="text-sm font-semibold text-white">Sample Email Subject</p>
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              This is how the header of your investor emails will look.
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-6">
          <div>
            <label className="mb-2 block text-sm font-medium">Brand Colour</label>
            <div className="flex items-center gap-2 flex-wrap">
              {BRAND_COLORS.map((bc) => (
                <button
                  key={bc.color}
                  type="button"
                  title={bc.label}
                  onClick={() => setForm((f) => ({ ...f, brandColor: bc.color }))}
                  className="h-9 w-9 rounded-md border-2 transition-all"
                  style={{
                    backgroundColor: bc.color,
                    borderColor: form.brandColor === bc.color ? 'var(--primary)' : 'var(--border)',
                    outline: form.brandColor === bc.color ? '2px solid var(--primary)' : 'none',
                    outlineOffset: 2,
                  }}
                />
              ))}
              <input
                type="color"
                value={form.brandColor}
                onChange={(e) => setForm((f) => ({ ...f, brandColor: e.target.value }))}
                title="Pick custom colour"
                className="h-9 w-9 cursor-pointer rounded-md border-2 border-dashed border-input p-0 bg-transparent"
              />
              <span className="ml-2 text-sm font-mono text-muted-foreground">{form.brandColor}</span>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Logo URL <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <p className="mb-2 text-xs text-muted-foreground">A URL to your company logo. Used in email headers. Recommended max height: 40px.</p>
            <input
              type="url"
              value={form.logoUrl}
              onChange={(e) => setForm((f) => ({ ...f, logoUrl: e.target.value }))}
              placeholder="https://example.com/logo.png"
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            {form.logoUrl && (
              <div className="mt-2 rounded-md border bg-muted/50 p-3">
                <p className="mb-1 text-xs text-muted-foreground">Preview</p>
                <img
                  src={form.logoUrl}
                  alt="Logo preview"
                  style={{ maxHeight: 40, maxWidth: 200 }}
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                />
              </div>
            )}
          </div>

          <div>
            <p className="mb-2 text-sm font-medium">Email Header Preview</p>
            <div className="overflow-hidden rounded-md border" style={{ maxWidth: 400 }}>
              <div style={{ backgroundColor: form.brandColor, padding: '12px 20px' }}>
                {form.logoUrl && <img src={form.logoUrl} alt="" style={{ maxHeight: 28, marginBottom: 6 }} onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }} />}
                <p className="text-sm font-semibold text-white">Sample Email Subject</p>
              </div>
              <div className="p-4 text-xs text-muted-foreground">
                This is how the header of your investor emails will look.
              </div>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button onClick={handleSave} disabled={saving} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
              {saving ? 'Saving...' : 'Save changes'}
            </button>
            <button onClick={handleCancel} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}

function WorkspaceLoanAgreementContent({ tenant }: { tenant: import('@/types/tenant.types').Tenant }) {
  const queryClient = useQueryClient()
  const [editingMode, setEditingMode] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [previewing, setPreviewing] = useState(false)
  const [confirmModal, setConfirmModal] = useState(false)
  const [form, setForm] = useState({
    agreementMode: tenant.agreementMode ?? '',
  })
  const [tagAnalysis, setTagAnalysis] = useState<import('@/stores/onboarding.store').TagAnalysis | null>(null)
  const fileInputRef = useCallback((node: HTMLInputElement | null) => { if (node) node.value = '' }, [])

  const agreementModes = [
    { value: 'NONE', label: 'No document management', description: 'Loans are activated immediately upon creation. No document upload required.' },
    { value: 'TEMPLATE', label: 'Use a template with placeholders', description: 'Upload your agreement template. The system auto-fills loan details for each new loan. Signed copy required before activation.' },
    { value: 'UPLOAD', label: 'Upload signed documents per loan', description: 'A signed agreement document must be uploaded for each loan before it can be activated. No template needed.' },
  ]

  const currentModeLabel = agreementModes.find((m) => m.value === tenant.agreementMode)?.label ?? tenant.agreementMode ?? 'Not set'

  const handleSaveMode = async () => {
    if (form.agreementMode !== tenant.agreementMode) {
      setConfirmModal(true)
      return
    }
    doSave()
  }

  const doSave = async () => {
    setSaving(true)
    setConfirmModal(false)
    try {
      await tenantApi.update({ agreementMode: form.agreementMode || undefined })
      queryClient.invalidateQueries({ queryKey: queryKeys.tenant.current })
      syncAuthStoreTenant()
      toast.success('Document workflow updated')
      setEditingMode(false)
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update')
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = () => {
    setForm({ agreementMode: tenant.agreementMode ?? '' })
    setEditingMode(false)
  }

  const downloadPlaceholderTags = useCallback(() => {
    const tags = [
      ['Tag', 'Category', 'Description'],
      ['{{INVESTOR_FULL_NAME}}', 'Investor', 'Full name of the investor'],
      ['{{INVESTOR_CODE}}', 'Investor', 'Unique investor code'],
      ['{{INVESTOR_ID_NUMBER}}', 'Investor', 'National ID or passport number'],
      ['{{INVESTOR_EMAIL}}', 'Investor', 'Email address'],
      ['{{INVESTOR_PHONE}}', 'Investor', 'Phone number'],
      ['{{INVESTOR_ADDRESS}}', 'Investor', 'Physical address'],
      ['{{INVESTOR_NATIONALITY}}', 'Investor', 'Nationality'],
      ['{{LOAN_CODE}}', 'Loan', 'Unique loan reference code'],
      ['{{LOAN_CURRENCY}}', 'Loan', 'Loan currency (e.g. USD, KES)'],
      ['{{LOAN_PRINCIPAL_AMOUNT}}', 'Loan', 'Principal amount invested'],
      ['{{LOAN_PROCEEDS}}', 'Loan', 'Net proceeds after fees'],
      ['{{LOAN_INTEREST_RATE}}', 'Loan', 'Nominal interest rate'],
      ['{{LOAN_EFFECTIVE_RATE}}', 'Loan', 'Effective annual rate'],
      ['{{LOAN_DISBURSEMENT_DATE}}', 'Loan', 'Date of disbursement'],
      ['{{LOAN_MATURITY_DATE}}', 'Loan', 'Maturity / end date'],
      ['{{LOAN_TENOR_MONTHS}}', 'Loan', 'Tenor in months'],
      ['{{LOAN_TENOR_DAYS}}', 'Loan', 'Tenor in days'],
      ['{{LOAN_TOTAL_INTEREST}}', 'Loan', 'Total interest amount'],
      ['{{LOAN_MATURITY_AMOUNT}}', 'Loan', 'Amount at maturity'],
      ['{{LOAN_MONTHLY_REPAYMENT}}', 'Loan', 'Monthly repayment amount'],
      ['{{LOAN_REPAYMENT_PERIODS}}', 'Loan', 'Number of repayment periods'],
      ['{{LOAN_INTEREST_MODEL}}', 'Loan', 'Interest calculation model'],
      ['{{LOAN_ASSET_CLASS}}', 'Loan', 'Asset class / product type'],
      ['{{ORG_NAME}}', 'Organisation', 'Organisation name'],
      ['{{ORG_ADDRESS}}', 'Organisation', 'Organisation address'],
      ['{{ORG_REG_NUMBER}}', 'Organisation', 'Registration number'],
      ['{{AGREEMENT_DATE}}', 'Date', 'Date the agreement is generated'],
      ['{{AGREEMENT_YEAR}}', 'Date', 'Year the agreement is generated'],
    ]
    const csv = tags.map(row => row.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'supported_placeholder_tags.csv'
    a.click()
    URL.revokeObjectURL(url)
  }, [])

  const handlePreviewTemplate = async () => {
    setPreviewing(true)
    try {
      const res = await tenantApi.downloadAgreementTemplate()
      const blob = new Blob([res.data], { type: res.headers['content-type'] || 'application/octet-stream' })
      const url = URL.createObjectURL(blob)
      window.open(url, '_blank')
      // Revoke after a delay to allow the new tab to load
      setTimeout(() => URL.revokeObjectURL(url), 10000)
    } catch {
      toast.error('Failed to load template preview')
    } finally {
      setPreviewing(false)
    }
  }

  const handleTemplateUpload = async (file: File) => {
    const allowedTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ]
    if (!allowedTypes.includes(file.type)) {
      toast.error('Only .docx and .pdf files are supported')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File size must be under 10MB')
      return
    }

    setUploading(true)
    try {
      const res = await tenantApi.uploadAgreementTemplate(file)
      setTagAnalysis(res.data.data!)
      queryClient.invalidateQueries({ queryKey: queryKeys.tenant.current })
      syncAuthStoreTenant()
      toast.success('Template uploaded successfully')
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to upload template')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Document Workflow Mode */}
      <div className="rounded-lg border bg-card p-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold">Loan Agreement Document Workflow</h3>
            <p className="mt-1 text-xs text-muted-foreground">Controls how loan agreement documents are handled across your workspace. Changes apply to new loans only.</p>
          </div>
          {!editingMode ? (
            <button onClick={() => setEditingMode(true)} className="rounded-md px-3 py-1.5 text-xs font-medium border border-input hover:bg-accent">Edit Mode</button>
          ) : (
            <button onClick={handleCancel} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Cancel">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <hr className="mt-3 mb-4 border-border" />

        {!editingMode ? (
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted">
              <FileText className="h-4 w-4 text-muted-foreground" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Current Mode</p>
              <p className="mt-0.5 text-sm font-semibold">{currentModeLabel}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-3">
              {agreementModes.map((mode) => (
                <label
                  key={mode.value}
                  className={cn(
                    'flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors',
                    form.agreementMode === mode.value ? 'border-primary bg-primary/5' : 'border-input hover:bg-accent/50'
                  )}
                >
                  <input
                    type="radio"
                    name="agreementMode"
                    value={mode.value}
                    checked={form.agreementMode === mode.value}
                    onChange={(e) => setForm((f) => ({ ...f, agreementMode: e.target.value }))}
                    className="mt-0.5 h-4 w-4 accent-primary"
                  />
                  <div>
                    <p className="text-sm font-medium">{mode.label}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{mode.description}</p>
                  </div>
                </label>
              ))}
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={handleSaveMode} disabled={saving} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                {saving ? 'Saving...' : 'Save changes'}
              </button>
              <button onClick={handleCancel} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">Cancel</button>
            </div>
          </div>
        )}
      </div>

      {/* Mode change confirmation modal */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setConfirmModal(false)}>
          <div className="w-full max-w-md rounded-lg border bg-card p-6 shadow-lg" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-semibold">Change Document Workflow</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              You are changing the document workflow from <strong>{currentModeLabel}</strong> to <strong>{agreementModes.find(m => m.value === form.agreementMode)?.label}</strong>.
              This will apply to all new loans. Loans already in progress will not be affected.
            </p>
            <div className="mt-4 flex justify-end gap-3">
              <button onClick={() => setConfirmModal(false)} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">Cancel</button>
              <button onClick={doSave} disabled={saving} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                {saving ? 'Saving...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Agreement Template (shown when mode is TEMPLATE) */}
      {tenant.agreementMode === 'TEMPLATE' && (
        <div className="rounded-lg border bg-card p-6">
          <h3 className="text-sm font-semibold">Agreement Template</h3>
          <hr className="mt-2 mb-4 border-border" />

          {tenant.agreementTemplateFileName ? (
            <div className="space-y-4">
              <div className="rounded-md border px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/10">
                    <FileText className="h-4 w-4 text-primary" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{tenant.agreementTemplateFileName}</p>
                    <p className="text-xs text-muted-foreground">
                      Uploaded: {tenant.agreementTemplateUploadedAt ? new Date(tenant.agreementTemplateUploadedAt).toLocaleDateString() : '—'}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <button
                    onClick={handlePreviewTemplate}
                    disabled={previewing}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md border border-input px-3 py-1.5 text-xs font-medium hover:bg-accent disabled:opacity-50 disabled:pointer-events-none"
                  >
                    {previewing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Eye className="h-3.5 w-3.5" />}
                    {previewing ? 'Loading…' : 'Preview'}
                  </button>
                  <label className="inline-flex cursor-pointer items-center justify-center rounded-md border border-input px-3 py-1.5 text-xs font-medium hover:bg-accent">
                    <input
                      type="file"
                      accept=".docx,.pdf"
                      className="hidden"
                      ref={fileInputRef}
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) handleTemplateUpload(f); e.target.value = '' }}
                      disabled={uploading}
                    />
                    {uploading ? 'Uploading...' : 'Replace Template'}
                  </label>
                </div>
              </div>

              {/* Show tag analysis after a new upload */}
              {tagAnalysis && (
                <div className="rounded-md border p-4 space-y-3">
                  <div className="flex items-center gap-2 text-sm">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    <span><strong>{tagAnalysis.recognizedTags.length}</strong> of {tagAnalysis.totalSupported} supported tags found</span>
                  </div>
                  {tagAnalysis.recognizedTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {tagAnalysis.recognizedTags.map(tag => (
                        <span key={tag} className="rounded bg-emerald-500/10 px-2 py-0.5 text-xs font-mono font-medium text-emerald-600 dark:text-emerald-400">
                          {`{{${tag}}}`}
                        </span>
                      ))}
                    </div>
                  )}
                  {tagAnalysis.unrecognizedTags.length > 0 && (
                    <div>
                      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-600">
                        <AlertTriangle className="h-3 w-3" />
                        {tagAnalysis.unrecognizedTags.length} unrecognized tag(s)
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {tagAnalysis.unrecognizedTags.map(tag => (
                          <span key={tag} className="rounded bg-amber-500/10 px-2 py-0.5 text-xs font-mono font-medium text-amber-600 dark:text-amber-400">
                            {`{{${tag}}}`}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <label className={cn(
                'flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed p-8 text-center transition-colors hover:border-primary hover:bg-primary/5',
                uploading && 'opacity-60 pointer-events-none'
              )}>
                <input
                  type="file"
                  accept=".docx,.pdf"
                  className="hidden"
                  ref={fileInputRef}
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) handleTemplateUpload(f); e.target.value = '' }}
                  disabled={uploading}
                />
                <Upload className="h-6 w-6 text-muted-foreground" />
                <p className="text-sm font-medium">{uploading ? 'Uploading...' : 'Upload Template'}</p>
                <p className="text-xs text-muted-foreground">Drag &amp; drop or click &middot; .docx, .pdf — Max 10MB</p>
              </label>
            </div>
          )}

          <div className="mt-4">
            <button onClick={downloadPlaceholderTags} className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline">
              <Download className="h-3.5 w-3.5" />
              Download supported placeholder tags
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function WorkspaceStaffGroupsContent() {
  const [groups, setGroups] = useState<StaffGroup[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const pageSize = 10
  const [editorGroup, setEditorGroup] = useState<StaffGroup | null | undefined>(undefined) // undefined = closed, null = new, StaffGroup = editing
  const [editorReadOnly, setEditorReadOnly] = useState(false)
  const [editorInitialTab, setEditorInitialTab] = useState<'identity' | 'access' | 'visibility' | 'members'>('identity')
  const [deleting, setDeleting] = useState<string | null>(null)
  const [confirmDeleteGroup, setConfirmDeleteGroup] = useState<StaffGroup | null>(null)
  const [inviteForGroup, setInviteForGroup] = useState<StaffGroup | null>(null)
  const [inviting, setInviting] = useState(false)
  const [inviteForm, setInviteForm] = useState({ email: '', firstName: '', lastName: '' })

  const handleGroupInvite = async () => {
    if (!inviteForm.email.trim() || !inviteForm.firstName.trim() || !inviteForm.lastName.trim()) {
      toast.error('Please fill in all required fields')
      return
    }
    setInviting(true)
    try {
      await usersApi.invite({
        email: inviteForm.email.trim(),
        firstName: inviteForm.firstName.trim(),
        lastName: inviteForm.lastName.trim(),
        role: 'STAFF',
        staffGroupId: inviteForGroup?.id,
      })
      toast.success(`Invitation sent to ${inviteForm.email}`)
      setInviteForm({ email: '', firstName: '', lastName: '' })
      setInviteForGroup(null)
      fetchGroups()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to send invitation')
    } finally {
      setInviting(false)
    }
  }

  const fetchGroups = useCallback(() => {
    setLoading(true)
    staffGroupsApi.getAll()
      .then((res) => setGroups(res.data.data))
      .catch(() => toast.error('Failed to load staff groups'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { fetchGroups() }, [fetchGroups])

  const handleDelete = async (group: StaffGroup) => {
    if (group.isSystem) {
      toast.error('System groups cannot be deleted')
      return
    }
    if (group.assignedStaffCount > 0 || group.members.length > 0) {
      toast.error('Cannot delete a group that has members. Remove all members first.')
      return
    }
    setConfirmDeleteGroup(group)
  }

  const executeDeleteGroup = async () => {
    const group = confirmDeleteGroup
    if (!group) return
    setConfirmDeleteGroup(null)
    setDeleting(group.id)
    try {
      await staffGroupsApi.delete(group.id)
      toast.success(`"${group.name}" deleted`)
      fetchGroups()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to delete group')
    } finally {
      setDeleting(null)
    }
  }

  const filtered = groups.filter((g) =>
    g.name.toLowerCase().includes(search.toLowerCase())
  )
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const paged = filtered.slice(page * pageSize, (page + 1) * pageSize)

  useEffect(() => { setPage(0) }, [search])

  if (loading) {
    return <div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div>
  }

  return (
    <>
    <div className="w-full rounded-lg border bg-card p-6 space-y-4 overflow-x-auto">
      {/* Toolbar: Search + Filter + Add */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search groups..."
            className="sm:w-64"
          />
          <button className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-input bg-background hover:bg-muted">
            <Filter className="h-4 w-4" />
          </button>
        </div>
        <button
          onClick={() => setEditorGroup(null)}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" />
          Add Group
        </button>
      </div>

      {/* Table */}
      {paged.length === 0 && filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12">
          <UsersRound className="mb-3 h-8 w-8 text-muted-foreground" />
          <p className="text-lg font-medium">No staff groups found</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {search ? 'Try adjusting your search' : 'Get started by adding your first group'}
          </p>
        </div>
      ) : (
        <>
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="px-4 py-3 text-left font-medium">Name</th>
                <th className="px-4 py-3 text-left font-medium">Members</th>
                <th className="px-4 py-3 text-left font-medium">Feature Access</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                <th className="w-28 px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((group) => (
                <tr key={group.id} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: group.colour || '#6b7280' }}
                      />
                      <span className="font-medium">{group.name}</span>
                      {group.isSystem && (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">System</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {group.assignedStaffCount} member{group.assignedStaffCount !== 1 ? 's' : ''}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {Object.entries(group.featureAccess || {})
                        .filter(([, access]) => access.enabled)
                        .map(([entity]) => (
                          <span key={entity} className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium capitalize text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                            {entity}
                          </span>
                        ))}
                      {!Object.values(group.featureAccess || {}).some(a => a.enabled) && (
                        <span className="text-[11px] text-muted-foreground">None</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-medium text-green-800 dark:bg-green-900 dark:text-green-200">
                      Active
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => { setEditorReadOnly(true); setEditorGroup(group) }} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="View">
                        <Eye className="h-4 w-4" />
                      </button>
                      <button onClick={() => { setEditorReadOnly(false); setEditorGroup(group) }} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Edit">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => { setInviteForm({ email: '', firstName: '', lastName: '' }); setInviteForGroup(group) }} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Invite Staff">
                        <UserPlus className="h-4 w-4" />
                      </button>
                      {!group.isSystem && (
                        <button
                          onClick={() => handleDelete(group)}
                          disabled={deleting === group.id || group.assignedStaffCount > 0 || group.members.length > 0}
                          className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-30 disabled:pointer-events-none"
                          title={group.assignedStaffCount > 0 || group.members.length > 0 ? 'Remove all members before deleting' : 'Delete'}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Page {page + 1} of {totalPages} ({filtered.length} total)
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              className="inline-flex h-9 items-center rounded-md border border-input px-3 text-sm font-medium hover:bg-accent disabled:opacity-50 disabled:pointer-events-none"
            >
              Previous
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
              className="inline-flex h-9 items-center rounded-md border border-input px-3 text-sm font-medium hover:bg-accent disabled:opacity-50 disabled:pointer-events-none"
            >
              Next
            </button>
          </div>
        </div>
        </>
      )}
    </div>

    {/* Staff Group Editor Modal */}
    {editorGroup !== undefined && (
      <StaffGroupEditor
        group={editorGroup}
        readOnly={editorReadOnly}
        initialTab={editorInitialTab}
        onClose={() => { setEditorGroup(undefined); setEditorReadOnly(false); setEditorInitialTab('identity') }}
        onSaved={() => { setEditorGroup(undefined); setEditorReadOnly(false); setEditorInitialTab('identity'); fetchGroups() }}
      />
    )}

    {/* Invite Staff to Group Modal */}
    {inviteForGroup && (
      <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-[10vh]">
        <div className="w-full max-w-md rounded-lg border bg-card shadow-lg">
          <div className="flex items-center justify-between border-b p-4">
            <div>
              <h3 className="text-base font-semibold">Invite Staff</h3>
              <p className="text-xs text-muted-foreground">
                Assigning to <span className="font-medium text-foreground">{inviteForGroup.name}</span>
              </p>
            </div>
            <button onClick={() => setInviteForGroup(null)} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-4 p-4">
            <p className="text-sm text-muted-foreground">
              Staff will receive an email invitation and be assigned to this group.
            </p>
            <div>
              <label className="mb-1 block text-sm font-medium">Email Address <span className="text-destructive">*</span></label>
              <input
                type="email"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="colleague@company.com"
                value={inviteForm.email}
                onChange={e => setInviteForm(f => ({ ...f, email: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sm font-medium">First Name <span className="text-destructive">*</span></label>
                <input
                  type="text"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder="Lisa"
                  value={inviteForm.firstName}
                  onChange={e => setInviteForm(f => ({ ...f, firstName: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Last Name <span className="text-destructive">*</span></label>
                <input
                  type="text"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder="Karimi"
                  value={inviteForm.lastName}
                  onChange={e => setInviteForm(f => ({ ...f, lastName: e.target.value }))}
                />
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-3 border-t p-4">
            <button onClick={() => setInviteForGroup(null)} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">
              Cancel
            </button>
            <button
              onClick={handleGroupInvite}
              disabled={inviting}
              className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" />
              {inviting ? 'Sending...' : 'Send Invitation'}
            </button>
          </div>
        </div>
      </div>
    )}

    <ConfirmDialog
      open={!!confirmDeleteGroup}
      onConfirm={executeDeleteGroup}
      onCancel={() => setConfirmDeleteGroup(null)}
      title={`Delete "${confirmDeleteGroup?.name}"?`}
      description="This action cannot be undone."
      confirmLabel="Delete"
      variant="danger"
    />
    </>
  )
}

function WorkspaceStaffContent() {
  const [users, setUsers] = useState<import('@/types/auth.types').User[]>([])
  const [groups, setGroups] = useState<StaffGroup[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const pageSize = 10
  const [showInvite, setShowInvite] = useState(false)
  const [inviting, setInviting] = useState(false)
  const [inviteForm, setInviteForm] = useState({ email: '', firstName: '', lastName: '', group: '' })
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [actionLoading, setActionLoading] = useState(false)
  const [confirmAction, setConfirmAction] = useState<{ type: 'remove' | 'delete' | 'enable'; userIds: string[]; label: string } | null>(null)
  const [disableModal, setDisableModal] = useState<import('@/types/auth.types').User | null>(null)
  const [disableReason, setDisableReason] = useState('')
  const currentUser = useAuthStore((s) => s.user)

  const fetchUsers = useCallback(() => {
    setLoading(true)
    usersApi.getAll()
      .then((res) => setUsers(res.data.data))
      .catch(() => toast.error('Failed to load staff'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    fetchUsers()
    staffGroupsApi.getAll()
      .then((res) => {
        setGroups(res.data.data)
        if (res.data.data.length > 0) setInviteForm(f => ({ ...f, group: res.data.data[0].name }))
      })
      .catch(() => {})
  }, [fetchUsers])

  const handleInvite = async () => {
    if (!inviteForm.email.trim() || !inviteForm.firstName.trim() || !inviteForm.lastName.trim()) {
      toast.error('Please fill in all required fields')
      return
    }
    setInviting(true)
    try {
      const selectedGroup = groups.find(g => g.name === inviteForm.group)
      await usersApi.invite({
        email: inviteForm.email.trim(),
        firstName: inviteForm.firstName.trim(),
        lastName: inviteForm.lastName.trim(),
        role: 'STAFF',
        staffGroupId: selectedGroup?.id,
      })
      toast.success(`Invitation sent to ${inviteForm.email}`)
      setInviteForm({ email: '', firstName: '', lastName: '', group: groups[0]?.name || '' })
      setShowInvite(false)
      fetchUsers()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to send invitation')
    } finally {
      setInviting(false)
    }
  }

  const handleInviteKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleInvite()
    }
  }

  const filtered = users.filter((u) =>
    u.role !== 'OWNER' && `${u.firstName} ${u.lastName} ${u.email}`.toLowerCase().includes(search.toLowerCase())
  )
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const paged = filtered.slice(page * pageSize, (page + 1) * pageSize)

  const toggleSelect = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }

  const toggleSelectAll = () => {
    if (selected.size === paged.length) {
      setSelected(new Set())
    } else {
      setSelected(new Set(paged.map(u => u.id)))
    }
  }

  const selectedWithGroup = [...selected].filter(id => {
    const u = users.find(u => u.id === id)
    return u && u.staffGroupId
  })

  const handleRemoveFromGroup = (userIds: string[]) => {
    if (userIds.length === 0) return
    const label = userIds.length === 1 ? 'this user' : `${userIds.length} users`
    setConfirmAction({ type: 'remove', userIds, label: `Remove ${label} from their group?` })
  }

  const handleDisableUser = (user: import('@/types/auth.types').User) => {
    setDisableReason('')
    setDisableModal(user)
  }

  const handleEnableUser = (user: import('@/types/auth.types').User) => {
    setConfirmAction({ type: 'enable', userIds: [user.id], label: `Re-enable "${user.firstName} ${user.lastName}"? They will be able to log in again.` })
  }

  const handleDeleteUser = (user: import('@/types/auth.types').User) => {
    setConfirmAction({ type: 'delete', userIds: [user.id], label: `Delete "${user.firstName} ${user.lastName}"? This action cannot be undone.` })
  }

  const executeConfirmAction = async () => {
    if (!confirmAction) return
    const { type, userIds } = confirmAction
    setConfirmAction(null)
    setActionLoading(true)
    try {
      if (type === 'remove') {
        const res = await usersApi.removeFromGroup(userIds)
        toast.success(res.data.message)
        setSelected(new Set())
      } else if (type === 'enable') {
        await usersApi.enable(userIds[0])
        const u = users.find(u => u.id === userIds[0])
        toast.success(`"${u?.firstName} ${u?.lastName}" has been re-enabled`)
      } else if (type === 'delete') {
        await usersApi.delete(userIds[0])
        const u = users.find(u => u.id === userIds[0])
        toast.success(`"${u?.firstName} ${u?.lastName}" deleted`)
        setSelected(prev => { const next = new Set(prev); next.delete(userIds[0]); return next })
      }
      fetchUsers()
    } catch (err: any) {
      const fallback = type === 'remove' ? 'Failed to remove from group' : type === 'enable' ? 'Failed to enable user' : 'Failed to delete user'
      toast.error(err?.response?.data?.message || fallback)
    } finally {
      setActionLoading(false)
    }
  }

  const executeDisable = async () => {
    if (!disableModal) return
    const user = disableModal
    setDisableModal(null)
    setActionLoading(true)
    try {
      await usersApi.disable(user.id, disableReason.trim() || undefined)
      toast.success(`"${user.firstName} ${user.lastName}" has been disabled`)
      fetchUsers()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to disable user')
    } finally {
      setActionLoading(false)
    }
  }

  useEffect(() => { setPage(0) }, [search])

  if (loading) {
    return <div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div>
  }

  return (
    <>
    <div className="w-full rounded-lg border bg-card p-6 space-y-4 overflow-x-auto">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search staff..."
            className="sm:w-64"
          />
          <button className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-input bg-background hover:bg-muted">
            <Filter className="h-4 w-4" />
          </button>
        </div>
        <button
          onClick={() => setShowInvite(true)}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <UserPlus className="h-4 w-4" />
          Invite Staff
        </button>
      </div>

      {/* Bulk Action Bar */}
      {selected.size > 0 && (
        <div className="flex items-center gap-3 rounded-md border bg-muted/50 px-4 py-2">
          <span className="text-sm font-medium">{selected.size} selected</span>
          <div className="h-4 w-px bg-border" />
          {selectedWithGroup.length > 0 && (
            <button
              onClick={() => handleRemoveFromGroup(selectedWithGroup)}
              disabled={actionLoading}
              className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent disabled:opacity-50"
            >
              <UserMinus className="h-3.5 w-3.5" />
              Remove from group ({selectedWithGroup.length})
            </button>
          )}
          <button
            onClick={() => { setSelected(new Set()) }}
            className="ml-auto text-xs text-muted-foreground hover:text-foreground"
          >
            Clear selection
          </button>
        </div>
      )}

      {/* Table */}
      {paged.length === 0 && filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12">
          <UsersRound className="mb-3 h-8 w-8 text-muted-foreground" />
          <p className="text-lg font-medium">No staff found</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {search ? 'Try adjusting your search' : 'Get started by inviting your first team member'}
          </p>
        </div>
      ) : (
        <>
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-gray-300"
                    checked={paged.length > 0 && selected.size === paged.length}
                    onChange={toggleSelectAll}
                  />
                </th>
                <th className="px-4 py-3 text-left font-medium">Name</th>
                <th className="px-4 py-3 text-left font-medium">Email</th>
                <th className="px-4 py-3 text-left font-medium">Role</th>
                <th className="px-4 py-3 text-left font-medium">Group</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                <th className="w-28 px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((user) => {
                const isOwner = user.role === 'OWNER'
                const isSelf = user.id === currentUser?.id
                const hasGroup = !!user.staffGroupId
                return (
                <tr key={user.id} className={cn('border-b last:border-0 hover:bg-muted/30', selected.has(user.id) && 'bg-primary/5')}>
                  <td className="px-4 py-3">
                    {!isOwner && !isSelf && (
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-gray-300"
                        checked={selected.has(user.id)}
                        onChange={() => toggleSelect(user.id)}
                      />
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                        {user.firstName.charAt(0)}{user.lastName.charAt(0)}
                      </div>
                      <span className="font-medium">{user.firstName} {user.lastName}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{user.email}</td>
                  <td className="px-4 py-3">
                    <span className="text-sm">{ROLE_LABELS[user.role]}</span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {groups.find(g => g.id === user.staffGroupId)?.name ?? '—'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col gap-0.5">
                      <span className={cn(
                        'inline-flex w-fit items-center rounded-full px-2 py-0.5 text-[10px] font-medium',
                        user.status === 'Active'
                          ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                          : user.status === 'Pending'
                            ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
                            : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                      )}>
                        {user.status}
                      </span>
                      {user.statusReason && (
                        <span className="text-[10px] text-muted-foreground">{user.statusReason}</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {!isOwner && !isSelf && (
                    <div className="flex items-center justify-end gap-1">
                      {user.status === 'Active' && (
                        <button
                          onClick={() => handleDisableUser(user)}
                          disabled={actionLoading}
                          className="rounded-md p-1.5 text-muted-foreground hover:bg-red-100 hover:text-red-700 dark:hover:bg-red-900/30 dark:hover:text-red-400 disabled:opacity-50"
                          title="Disable user"
                        >
                          <ShieldOff className="h-4 w-4" />
                        </button>
                      )}
                      {user.status === 'Suspended' && (
                        <button
                          onClick={() => handleEnableUser(user)}
                          disabled={actionLoading}
                          className="rounded-md p-1.5 text-muted-foreground hover:bg-green-100 hover:text-green-700 dark:hover:bg-green-900/30 dark:hover:text-green-400 disabled:opacity-50"
                          title="Re-enable user"
                        >
                          <ShieldCheck className="h-4 w-4" />
                        </button>
                      )}
                      {hasGroup && (
                        <button
                          onClick={() => handleRemoveFromGroup([user.id])}
                          disabled={actionLoading}
                          className="rounded-md p-1.5 text-muted-foreground hover:bg-amber-100 hover:text-amber-700 dark:hover:bg-amber-900/30 dark:hover:text-amber-400 disabled:opacity-50"
                          title="Remove from group"
                        >
                          <UserMinus className="h-4 w-4" />
                        </button>
                      )}
                      {!hasGroup && (
                        <button
                          onClick={() => handleDeleteUser(user)}
                          disabled={actionLoading}
                          className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                          title="Delete user"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    )}
                  </td>
                </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Page {page + 1} of {totalPages} ({filtered.length} total)
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              className="inline-flex h-9 items-center rounded-md border border-input px-3 text-sm font-medium hover:bg-accent disabled:opacity-50 disabled:pointer-events-none"
            >
              Previous
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
              className="inline-flex h-9 items-center rounded-md border border-input px-3 text-sm font-medium hover:bg-accent disabled:opacity-50 disabled:pointer-events-none"
            >
              Next
            </button>
          </div>
        </div>
        </>
      )}
    </div>

    {/* Invite Staff Modal */}
    {showInvite && (
      <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-[10vh]">
        <div className="w-full max-w-md rounded-lg border bg-card shadow-lg">
          <div className="flex items-center justify-between border-b p-4">
            <h3 className="text-base font-semibold">Invite Staff</h3>
            <button onClick={() => setShowInvite(false)} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-4 p-4" onKeyDown={handleInviteKeyDown}>
            <p className="text-sm text-muted-foreground">
              Staff will receive an email invitation with a secure sign-in link.
            </p>
            <div>
              <label className="mb-1 block text-sm font-medium">Email Address <span className="text-destructive">*</span></label>
              <input
                type="email"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="colleague@company.com"
                value={inviteForm.email}
                onChange={e => setInviteForm(f => ({ ...f, email: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sm font-medium">First Name <span className="text-destructive">*</span></label>
                <input
                  type="text"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder="Lisa"
                  value={inviteForm.firstName}
                  onChange={e => setInviteForm(f => ({ ...f, firstName: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Last Name <span className="text-destructive">*</span></label>
                <input
                  type="text"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder="Karimi"
                  value={inviteForm.lastName}
                  onChange={e => setInviteForm(f => ({ ...f, lastName: e.target.value }))}
                />
              </div>
            </div>
            {groups.length > 0 && (
              <div>
                <label className="mb-1 block text-sm font-medium">Permission Group</label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={inviteForm.group}
                  onChange={e => setInviteForm(f => ({ ...f, group: e.target.value }))}
                >
                  {groups.map(g => (
                    <option key={g.id} value={g.name}>{g.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <div className="flex justify-end gap-3 border-t p-4">
            <button onClick={() => setShowInvite(false)} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">
              Cancel
            </button>
            <button
              onClick={handleInvite}
              disabled={inviting}
              className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" />
              {inviting ? 'Sending...' : 'Send Invitation'}
            </button>
          </div>
        </div>
      </div>
    )}

    {/* Confirm action modal (remove from group, delete, enable) */}
    <ConfirmDialog
      open={!!confirmAction}
      onConfirm={executeConfirmAction}
      onCancel={() => setConfirmAction(null)}
      title={confirmAction?.type === 'remove' ? 'Remove from group' : confirmAction?.type === 'delete' ? 'Delete user' : 'Re-enable user'}
      description={confirmAction?.label}
      confirmLabel={confirmAction?.type === 'delete' ? 'Delete' : confirmAction?.type === 'remove' ? 'Remove' : 'Enable'}
      variant={confirmAction?.type === 'enable' ? 'default' : 'danger'}
    />

    {/* Disable user modal with reason input */}
    {disableModal && (
      <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-[10vh]">
        <div className="w-full max-w-md rounded-lg border bg-card shadow-lg">
          <div className="flex items-center justify-between border-b p-4">
            <h3 className="text-base font-semibold">Disable User</h3>
            <button onClick={() => setDisableModal(null)} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-4 p-4">
            <p className="text-sm text-muted-foreground">
              Disable <span className="font-medium text-foreground">"{disableModal.firstName} {disableModal.lastName}"</span>? They will be logged out immediately and unable to log in again.
            </p>
            <div>
              <label className="mb-1 block text-sm font-medium">Reason <span className="text-muted-foreground font-normal">(optional)</span></label>
              <input
                type="text"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="e.g. Contract ended"
                value={disableReason}
                onChange={e => setDisableReason(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') executeDisable() }}
                autoFocus
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 border-t p-4">
            <button onClick={() => setDisableModal(null)} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">
              Cancel
            </button>
            <button
              onClick={executeDisable}
              className="inline-flex items-center rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-red-700"
            >
              Disable
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  )
}

/* ─── Billing Tab ─── */
function BillingTab() {
  const { data: usage } = usePlanUsage()
  const { data: tenant } = useTenantInfo()
  const { data: plans, isLoading: plansLoading } = useBillingPlans()
  const { data: txData, isLoading: txLoading } = useBillingTransactions()
  const createCheckout = useCreateCheckout()
  const [currencyModal, setCurrencyModal] = useState<SubscriptionPlanDetail | null>(null)

  const currentTier = usage?.tier ?? tenant?.subscriptionTier ?? 'STARTER'
  const tierOrder = (t: string) => t === 'STARTER' ? 0 : t === 'PRO' ? 1 : t === 'MAX' ? 2 : -1

  const handleUpgrade = (plan: SubscriptionPlanDetail) => {
    setCurrencyModal(plan)
  }

  const handleCheckout = (currency: 'USD' | 'ZAR') => {
    if (!currencyModal) return
    createCheckout.mutate({ targetTier: currencyModal.tier, currency })
    setCurrencyModal(null)
  }

  if (plansLoading) {
    return <div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div>
  }

  const transactions = txData ? ('data' in txData ? txData.data : []) : []

  return (
    <div className="space-y-8">
      {/* Pricing Cards */}
      <Section title="Choose Your Plan">
        <div className="grid gap-4 md:grid-cols-3">
          {(plans ?? []).map((plan) => {
            const isCurrent = plan.tier === currentTier
            const isUpgrade = tierOrder(plan.tier) > tierOrder(currentTier)

            return (
              <div
                key={plan.tier}
                className={cn(
                  'relative rounded-lg border p-5 transition-shadow',
                  isCurrent
                    ? 'border-primary bg-primary/5 shadow-md'
                    : 'border-border hover:shadow-sm'
                )}
              >
                {isCurrent && (
                  <span className="absolute -top-2.5 left-4 rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
                    Current Plan
                  </span>
                )}

                <div className="mb-4">
                  <div className="flex items-center gap-2">
                    {plan.tier === 'MAX' ? (
                      <Crown className="h-5 w-5 text-amber-500" />
                    ) : plan.tier === 'PRO' ? (
                      <Zap className="h-5 w-5 text-blue-500" />
                    ) : (
                      <CreditCard className="h-5 w-5 text-muted-foreground" />
                    )}
                    <h3 className="text-lg font-bold">{plan.tier}</h3>
                  </div>
                  <div className="mt-2">
                    {plan.monthlyPrice === 0 ? (
                      <p className="text-2xl font-bold">Free</p>
                    ) : (
                      <>
                        <p className="text-2xl font-bold">${plan.monthlyPrice}<span className="text-sm font-normal text-muted-foreground">/mo</span></p>
                        <p className="text-sm text-muted-foreground">R{plan.monthlyPriceZar.toLocaleString()}/mo</p>
                      </>
                    )}
                  </div>
                </div>

                <div className="mb-4 space-y-1.5 text-sm text-muted-foreground">
                  <p>{plan.maxInvestors >= 999999 ? 'Unlimited' : plan.maxInvestors} investor{plan.maxInvestors !== 1 ? 's' : ''}</p>
                  <p>{plan.maxLoans >= 999999 ? 'Unlimited' : plan.maxLoans} loan{plan.maxLoans !== 1 ? 's' : ''}</p>
                  <p>{plan.maxUsers >= 999999 ? 'Unlimited' : plan.maxUsers} staff</p>
                </div>

                <ul className="mb-5 space-y-1.5">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                {isCurrent ? (
                  <button
                    disabled
                    className="w-full rounded-md border border-primary/30 bg-primary/10 px-4 py-2 text-sm font-medium text-primary"
                  >
                    Current Plan
                  </button>
                ) : isUpgrade ? (
                  <button
                    onClick={() => handleUpgrade(plan)}
                    disabled={createCheckout.isPending}
                    className="w-full rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                  >
                    {createCheckout.isPending ? 'Processing...' : 'Upgrade'}
                  </button>
                ) : (
                  <button
                    disabled
                    className="w-full rounded-md border border-input px-4 py-2 text-sm font-medium text-muted-foreground"
                    title="Downgrades are not supported"
                  >
                    Downgrade
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </Section>

      {/* Payment History */}
      <Section title="Payment History">
        {txLoading ? (
          <div className="flex justify-center py-6"><LoadingSpinner /></div>
        ) : transactions.length === 0 ? (
          <div className="rounded-lg border border-dashed border-input p-6 text-center">
            <p className="text-sm text-muted-foreground">No payment history yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="pb-2 pr-4 font-medium">Date</th>
                  <th className="pb-2 pr-4 font-medium">Plan</th>
                  <th className="pb-2 pr-4 font-medium">Amount</th>
                  <th className="pb-2 pr-4 font-medium">Currency</th>
                  <th className="pb-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx.id} className="border-b last:border-0">
                    <td className="py-3 pr-4">{new Date(tx.createdAt).toLocaleDateString()}</td>
                    <td className="py-3 pr-4 font-medium">{tx.targetTier}</td>
                    <td className="py-3 pr-4">{tx.currency === 'ZAR' ? 'R' : '$'}{Number(tx.amount).toLocaleString()}</td>
                    <td className="py-3 pr-4">{tx.currency}</td>
                    <td className="py-3">
                      <span className={cn(
                        'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium',
                        tx.status === 'COMPLETED' && 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
                        tx.status === 'PENDING' && 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
                        tx.status === 'FAILED' && 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
                      )}>
                        {tx.status.charAt(0) + tx.status.slice(1).toLowerCase()}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      {/* Currency Picker Modal */}
      {currencyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setCurrencyModal(null)}>
          <div className="w-full max-w-sm rounded-lg bg-card border shadow-lg" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b p-4">
              <h3 className="text-base font-semibold">Choose Currency</h3>
              <button onClick={() => setCurrencyModal(null)} className="rounded-md p-1 text-muted-foreground hover:bg-accent">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <p className="text-sm text-muted-foreground">
                Select your payment currency for the <span className="font-medium text-foreground">{currencyModal.tier}</span> plan.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => handleCheckout('USD')}
                  className="flex flex-col items-center gap-1 rounded-lg border border-input p-4 hover:border-primary hover:bg-primary/5 transition-colors"
                >
                  <DollarSign className="h-6 w-6 text-emerald-600" />
                  <span className="text-lg font-bold">${currencyModal.monthlyPrice}</span>
                  <span className="text-xs text-muted-foreground">USD</span>
                </button>
                <button
                  onClick={() => handleCheckout('ZAR')}
                  className="flex flex-col items-center gap-1 rounded-lg border border-input p-4 hover:border-primary hover:bg-primary/5 transition-colors"
                >
                  <span className="text-lg font-bold text-emerald-600">R</span>
                  <span className="text-lg font-bold">R{currencyModal.monthlyPriceZar.toLocaleString()}</span>
                  <span className="text-xs text-muted-foreground">ZAR</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ─── Plan Usage Tab ─── */
function PlanUsageTab() {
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

  const UNLIMITED_THRESHOLD = 100_000
  const isUnlimited = (max: number) => max >= UNLIMITED_THRESHOLD

  const resources = [
    { label: 'Investors', current: usage.currentInvestors, max: usage.maxInvestors },
    { label: 'Loans', current: usage.currentLoans, max: usage.maxLoans },
    { label: 'Staff', current: usage.currentUsers, max: usage.maxUsers },
  ]

  return (
    <div className="space-y-6">
      <Section title="Resource Usage">
        <div className="space-y-5">
          {resources.map((r) => {
            const unlimited = isUnlimited(r.max)
            const pct = unlimited ? 0 : r.max > 0 ? Math.min((r.current / r.max) * 100, 100) : 0
            const atLimit = !unlimited && r.current >= r.max
            return (
              <div key={r.label}>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{r.label}</span>
                  <span className={cn('text-muted-foreground', atLimit && 'font-medium text-red-600 dark:text-red-400')}>
                    {r.current}{unlimited ? ' / Unlimited' : ` / ${r.max}`}
                  </span>
                </div>
                {unlimited ? (
                  <div className="mt-2 flex items-center gap-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <div className="h-full w-full rounded-full bg-emerald-500/30" />
                    </div>
                    <span className="w-10 text-right text-xs text-emerald-600 dark:text-emerald-400">
                      ∞
                    </span>
                  </div>
                ) : (
                  <div className="mt-2 flex items-center gap-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all',
                          atLimit ? 'bg-red-500' : pct >= 80 ? 'bg-yellow-500' : 'bg-blue-500'
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-10 text-right text-xs text-muted-foreground">
                      {Math.round(pct)}%
                    </span>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </Section>

      {resources.some((r) => !isUnlimited(r.max) && r.current >= r.max) && (
        <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-4 dark:border-yellow-900 dark:bg-yellow-950">
          <p className="text-sm text-yellow-800 dark:text-yellow-200">
            You've reached one or more plan limits. Upgrade to continue growing.
          </p>
        </div>
      )}
    </div>
  )
}

/* ─── Shared Components ─── */
function Section({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </div>
  )
}

function StatusPill({ status }: { status: string }) {
  const colorMap: Record<string, string> = {
    ACTIVE: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
    SUSPENDED: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
    CANCELLED: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
  }
  return (
    <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium', colorMap[status] ?? 'bg-muted text-muted-foreground')}>
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  )
}

function FieldDisplay({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-medium">{value}</p>
    </div>
  )
}

function FormField({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div>
      <label className="mb-1 block text-sm text-muted-foreground">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
    </div>
  )
}
