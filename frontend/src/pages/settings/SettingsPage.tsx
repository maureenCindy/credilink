import { useState, useEffect, useCallback } from 'react'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth.store'
import { useUiStore } from '@/stores/ui.store'
import { usePlanUsage, useTenantInfo } from '@/hooks/useTenant'
import { useLogout } from '@/hooks/useAuth'
import { usersApi } from '@/api/users.api'
import { staffGroupsApi } from '@/api/staff-groups.api'
import { tenantApi } from '@/api/tenant.api'
import { queryKeys } from '@/lib/query-keys'
import { useQueryClient } from '@tanstack/react-query'
import { ROLE_LABELS } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import type { StaffGroup } from '@/types/staff-group.types'
import { SearchInput } from '@/components/common/SearchInput'
import StaffGroupEditor from './StaffGroupEditor'
import {
  Sun, Moon, Monitor, Pencil, X, Eye, Trash2, UsersRound, Plus, Filter,
  DollarSign, Bell, Calendar, Hash, FileText, UserPlus, UserMinus,
  Upload, Download, CheckCircle2, AlertTriangle,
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

const ALL_TABS = ['My Profile', 'My Workspace', 'Billing', 'Plan Usage', 'Privacy'] as const
type Tab = (typeof ALL_TABS)[number]
const STAFF_TABS: Tab[] = ['My Profile', 'Privacy']

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<Tab>('My Profile')
  const { data: tenant } = useTenantInfo()
  const userRole = useAuthStore((s) => s.user?.role)
  const tabs = userRole === 'STAFF' ? STAFF_TABS : ALL_TABS

  return (
    <div className="w-full space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage your account, workspace, and preferences.
        </p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 overflow-x-auto border-b">
        {tabs.map((tab) => (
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
      {activeTab === 'My Profile' && <MyProfileTab />}
      {activeTab === 'My Workspace' && <MyWorkspaceTab />}
      {activeTab === 'Billing' && <BillingTab />}
      {activeTab === 'Plan Usage' && <PlanUsageTab />}
      {activeTab === 'Privacy' && <PrivacyTab />}
    </div>
  )
}

/* ─── My Profile Tab ─── */
function MyProfileTab() {
  const user = useAuthStore((s) => s.user)
  const theme = useUiStore((s) => s.theme)
  const setTheme = useUiStore((s) => s.setTheme)
  const logout = useLogout()

  const [editing, setEditing] = useState(false)
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [saving, setSaving] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  if (!user) return null

  const handleSaveProfile = async () => {
    setSaving(true)
    try {
      const response = await usersApi.updateProfile({ phone: phone || undefined })
      const updated = response.data.data
      // Update auth store with new user data
      useAuthStore.getState().setAuth(
        useAuthStore.getState().accessToken!,
        { ...user, phone: updated.phone },
        useAuthStore.getState().tenant!
      )
      toast.success('Profile updated')
      setEditing(false)
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to update profile'
      toast.error(msg)
    } finally {
      setSaving(false)
    }
  }

  const handleCancelEdit = () => {
    setPhone(user.phone ?? '')
    setEditing(false)
  }

  return (
    <div className="space-y-6">
      {/* Profile */}
      <Section
        title="Profile"
        action={
          !editing ? (
            <button
              onClick={() => { setPhone(user.phone ?? ''); setEditing(true) }}
              className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              title="Edit profile"
            >
              <Pencil className="h-4 w-4" />
            </button>
          ) : (
            <button
              onClick={handleCancelEdit}
              className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              title="Cancel editing"
            >
              <X className="h-4 w-4" />
            </button>
          )
        }
      >
        <div className="mb-4 flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-xl font-semibold text-primary-foreground">
            {user.firstName.charAt(0)}{user.lastName.charAt(0)}
          </div>
          <div>
            <p className="font-semibold">{user.firstName} {user.lastName}</p>
            <p className="text-sm text-muted-foreground">{ROLE_LABELS[user.role]}</p>
          </div>
        </div>

        {!editing ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <FieldDisplay label="Full Name" value={`${user.firstName} ${user.lastName}`} />
            <FieldDisplay label="Email" value={user.email} />
            <FieldDisplay label="Phone" value={user.phone ?? 'Not provided'} />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FieldDisplay label="Full Name" value={`${user.firstName} ${user.lastName}`} />
              <FieldDisplay label="Email" value={user.email} />
            </div>
            <div className="max-w-xs">
              <label htmlFor="edit-phone" className="mb-1 block text-sm text-muted-foreground">
                Phone
              </label>
              <input
                id="edit-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 234 567 8900"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <div className="flex gap-3">
              <button
                onClick={handleSaveProfile}
                disabled={saving}
                className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save changes'}
              </button>
              <button
                onClick={handleCancelEdit}
                className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </Section>

      {/* Appearance */}
      <Section title="Appearance">
        <p className="mb-4 text-sm text-muted-foreground">
          Choose how Tenora looks to you.
        </p>
        <div className="flex gap-3">
          {([
            { value: 'light', label: 'Light', Icon: Sun },
            { value: 'dark', label: 'Dark', Icon: Moon },
            { value: 'system', label: 'System', Icon: Monitor },
          ] as const).map(({ value, label, Icon }) => (
            <button
              key={value}
              onClick={() => setTheme(value)}
              className={cn(
                'flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors',
                theme === value
                  ? 'border-primary bg-primary/5 text-foreground'
                  : 'border-input text-muted-foreground hover:bg-accent'
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>
      </Section>

      {/* Two-Factor Authentication */}
      <TwoFactorSection />

      {/* Session */}
      <Section title="Session">
        <p className="mb-4 text-sm text-muted-foreground">
          Log out of your current session on this device.
        </p>
        <button
          onClick={logout}
          className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent"
        >
          Log out
        </button>
      </Section>

      {/* Danger Zone — owner only */}
      {user?.role !== 'STAFF' && (
      <Section title="Danger Zone">
        <p className="mb-4 text-sm text-muted-foreground">
          Permanently delete your account and all associated data. This action cannot be undone.
        </p>
        {!showDeleteConfirm ? (
          <button
            onClick={() => setShowDeleteConfirm(true)}
            className="rounded-md bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground hover:bg-destructive/90"
          >
            Delete account
          </button>
        ) : (
          <div className="rounded-lg border border-destructive/50 bg-destructive/5 p-4">
            <p className="mb-3 text-sm font-medium">
              Are you sure? This will permanently delete your account.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent"
              >
                Cancel
              </button>
              <button
                className="rounded-md bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 opacity-50 cursor-not-allowed"
                disabled
                title="Coming soon"
              >
                Confirm deletion
              </button>
            </div>
          </div>
        )}
      </Section>
      )}
    </div>
  )
}

/* ─── My Workspace Tab ─── */
const WORKSPACE_TABS = ['Identity', 'Preferences', 'Loan Agreement', 'Staff Groups', 'Staff'] as const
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
    <div className="flex gap-6">
      {/* Vertical sub-tabs */}
      <div className="flex w-40 shrink-0 flex-col gap-1 border-r pr-4">
        {WORKSPACE_TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setSubTab(tab)}
            className={cn(
              'rounded-md px-3 py-2 text-left text-sm font-medium transition-colors',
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
      <div className="min-w-0 flex-1 overflow-hidden space-y-6">
        {subTab === 'Identity' && <WorkspaceGeneralContent tenant={tenant} />}
        {subTab === 'Preferences' && <WorkspacePreferencesContent tenant={tenant} />}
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
    notificationChannel: tenant.notificationChannel ?? '',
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
    setForm({
      preferredCurrency: tenant.currency ?? '',
      notificationChannel: tenant.notificationChannel ?? '',
      dateFormat: tenant.dateFormat ?? '',
      numberFormat: tenant.numberFormat ?? '',
    })
    setEditing(false)
  }

  const currencies = tenant.currency ? [tenant.currency] : []
  const CHANNEL_LABELS: Record<string, string> = { email: 'Email', sms: 'SMS', sms_email: 'SMS + Email' }
  const channels = tenant.notificationChannel
    ? [CHANNEL_LABELS[tenant.notificationChannel] ?? tenant.notificationChannel]
    : []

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
              { value: 'email', label: 'Email only' },
              { value: 'sms', label: 'SMS only' },
              { value: 'sms_email', label: 'SMS + Email' },
            ].map((opt) => (
              <label key={opt.value} className="flex items-center gap-3 cursor-pointer">
                <input
                  type="radio"
                  name="notificationChannel"
                  checked={form.notificationChannel === opt.value}
                  onChange={() => setForm((f) => ({ ...f, notificationChannel: opt.value }))}
                  className="h-4 w-4 border-input"
                />
                <span className="text-sm">{opt.label}</span>
              </label>
            ))}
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

function WorkspaceLoanAgreementContent({ tenant }: { tenant: import('@/types/tenant.types').Tenant }) {
  const queryClient = useQueryClient()
  const [editingMode, setEditingMode] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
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
    try {
      const res = await tenantApi.downloadAgreementTemplate()
      const blob = new Blob([res.data], { type: res.headers['content-type'] || 'application/octet-stream' })
      const url = URL.createObjectURL(blob)
      window.open(url, '_blank')
      // Revoke after a delay to allow the new tab to load
      setTimeout(() => URL.revokeObjectURL(url), 10000)
    } catch {
      toast.error('Failed to load template preview')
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
              <div className="flex items-center justify-between rounded-md border px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/10">
                    <FileText className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">{tenant.agreementTemplateFileName}</p>
                    <p className="text-xs text-muted-foreground">
                      Uploaded: {tenant.agreementTemplateUploadedAt ? new Date(tenant.agreementTemplateUploadedAt).toLocaleDateString() : '—'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handlePreviewTemplate}
                    className="inline-flex items-center gap-1.5 rounded-md border border-input px-3 py-1.5 text-xs font-medium hover:bg-accent"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </button>
                  <label className="cursor-pointer rounded-md border border-input px-3 py-1.5 text-xs font-medium hover:bg-accent">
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
    if (!window.confirm(`Delete "${group.name}"? This action cannot be undone.`)) return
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
        <div className="rounded-md border">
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

  const handleRemoveFromGroup = async (userIds: string[]) => {
    if (userIds.length === 0) return
    const label = userIds.length === 1 ? 'this user' : `${userIds.length} users`
    if (!window.confirm(`Remove ${label} from their group?`)) return
    setActionLoading(true)
    try {
      const res = await usersApi.removeFromGroup(userIds)
      toast.success(res.data.message)
      setSelected(new Set())
      fetchUsers()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to remove from group')
    } finally {
      setActionLoading(false)
    }
  }

  const handleDeleteUser = async (user: import('@/types/auth.types').User) => {
    if (!window.confirm(`Delete "${user.firstName} ${user.lastName}"? This action cannot be undone.`)) return
    setActionLoading(true)
    try {
      await usersApi.delete(user.id)
      toast.success(`"${user.firstName} ${user.lastName}" deleted`)
      setSelected(prev => { const next = new Set(prev); next.delete(user.id); return next })
      fetchUsers()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to delete user')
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
        <div className="rounded-md border">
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
    </>
  )
}

/* ─── Billing Tab ─── */
function BillingTab() {
  const { data: usage, isLoading } = usePlanUsage()
  const { data: tenant } = useTenantInfo()

  if (isLoading) {
    return <div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div>
  }

  const planDescriptions: Record<string, string> = {
    STARTER: '5 investors, 10 loans, 2 users',
    PRO: '25 investors, unlimited loans, 5 users',
    MAX: 'Unlimited investors, loans, and users',
  }

  const tier = usage?.tier ?? tenant?.subscriptionTier ?? ''
  const isMax = tier === 'MAX'

  return (
    <div className="space-y-6">
      {/* Current plan */}
      <Section title="Current Plan">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-lg font-bold">{tier || '-'}</p>
              {isMax && (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-medium text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300">
                  Top tier
                </span>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              {planDescriptions[tier] ?? 'Custom plan'}
            </p>
          </div>
          {!isMax && (
            <button className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              Upgrade plan
            </button>
          )}
        </div>
      </Section>

      {/* Payment method */}
      <Section title="Payment Method">
        <div className="rounded-lg border border-dashed border-input p-6 text-center">
          <p className="text-sm text-muted-foreground">
            Payment integration coming soon.
          </p>
        </div>
      </Section>

      {/* Invoices */}
      <Section title="Invoices">
        <div className="rounded-lg border border-dashed border-input p-6 text-center">
          <p className="text-sm text-muted-foreground">
            No invoices yet.
          </p>
        </div>
      </Section>

      {/* Cancel plan */}
      <Section title="Cancel Plan">
        <p className="mb-4 text-sm text-muted-foreground">
          Cancelling your plan will downgrade you to the free tier at the end of your billing period.
        </p>
        <button
          className="rounded-md border border-destructive/50 px-4 py-2 text-sm font-medium text-destructive hover:bg-destructive/5"
          disabled
          title="Coming soon"
        >
          Cancel plan
        </button>
      </Section>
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
    { label: 'Users', current: usage.currentUsers, max: usage.maxUsers },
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

/* ─── Privacy Tab ─── */
function PrivacyTab() {
  return (
    <div className="space-y-6">
      <Section title="Privacy">
        <p className="mb-6 text-sm text-muted-foreground">
          Learn how your information is protected when using CrediLink, and review our
          Privacy Policy and Terms of Service for more details.
        </p>
        <div className="space-y-3">
          <a
            href="/privacy-policy"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between rounded-lg border p-4 text-sm font-medium transition-colors hover:bg-accent"
          >
            Privacy Policy
            <svg className="h-4 w-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </a>
          <a
            href="/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between rounded-lg border p-4 text-sm font-medium transition-colors hover:bg-accent"
          >
            Terms of Service
            <svg className="h-4 w-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </a>
        </div>
      </Section>
    </div>
  )
}

/* ─── Two-Factor Authentication Section ─── */
function TwoFactorSection() {
  const user = useAuthStore((s) => s.user)
  const [step, setStep] = useState<'idle' | 'setup' | 'disable'>('idle')
  const [qrCodeUri, setQrCodeUri] = useState('')
  const [secret, setSecret] = useState('')
  const [code, setCode] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  if (!user) return null

  const handleSetup = async () => {
    setIsLoading(true)
    setError('')
    try {
      const response = await usersApi.setup2fa()
      setSecret(response.data.data.secret)
      setQrCodeUri(response.data.data.qrCodeUri)
      setStep('setup')
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to initiate 2FA setup')
    } finally {
      setIsLoading(false)
    }
  }

  const handleVerify = async () => {
    if (code.length !== 6) return
    setIsLoading(true)
    setError('')
    try {
      await usersApi.verify2fa(code)
      toast.success('Two-factor authentication enabled successfully')
      useAuthStore.getState().setAuth(
        useAuthStore.getState().accessToken!,
        { ...user, is2faEnabled: true },
        useAuthStore.getState().tenant!
      )
      setStep('idle')
      setCode('')
      setSecret('')
      setQrCodeUri('')
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Invalid verification code')
    } finally {
      setIsLoading(false)
    }
  }

  const handleDisable = async () => {
    if (code.length !== 6) return
    setIsLoading(true)
    setError('')
    try {
      await usersApi.disable2fa(code)
      toast.success('Two-factor authentication disabled')
      useAuthStore.getState().setAuth(
        useAuthStore.getState().accessToken!,
        { ...user, is2faEnabled: false },
        useAuthStore.getState().tenant!
      )
      setStep('idle')
      setCode('')
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Invalid verification code')
    } finally {
      setIsLoading(false)
    }
  }

  const handleCancel = () => {
    setStep('idle')
    setCode('')
    setError('')
    setSecret('')
    setQrCodeUri('')
  }

  return (
    <Section title="Two-Factor Authentication">
      {step === 'idle' && (
        <>
          <p className="mb-4 text-sm text-muted-foreground">
            {user.is2faEnabled
              ? 'Two-factor authentication is enabled on your account.'
              : 'Add an extra layer of security to your account by enabling two-factor authentication.'}
          </p>
          <div className="flex items-center gap-3">
            <span
              className={cn(
                'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
                user.is2faEnabled
                  ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                  : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
              )}
            >
              {user.is2faEnabled ? 'Enabled' : 'Disabled'}
            </span>
            {user.is2faEnabled ? (
              <button
                onClick={() => { setStep('disable'); setCode(''); setError(''); }}
                className="rounded-md border border-destructive/50 px-4 py-2 text-sm font-medium text-destructive hover:bg-destructive/5"
              >
                Disable 2FA
              </button>
            ) : (
              <button
                onClick={handleSetup}
                disabled={isLoading}
                className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {isLoading ? 'Setting up...' : 'Enable 2FA'}
              </button>
            )}
          </div>
        </>
      )}

      {step === 'setup' && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Scan the QR code below with your authenticator app (e.g., Google Authenticator, Authy),
            then enter the 6-digit code to verify.
          </p>

          <div className="flex justify-center">
            <div className="rounded-lg border bg-white p-4">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(qrCodeUri)}`}
                alt="2FA QR Code"
                className="h-[200px] w-[200px]"
              />
            </div>
          </div>

          <div className="rounded-lg border bg-muted/50 p-3">
            <p className="mb-1 text-xs font-medium text-muted-foreground">
              Can't scan the QR code? Enter this key manually:
            </p>
            <p className="select-all break-all font-mono text-sm font-medium">{secret}</p>
          </div>

          <div className="space-y-2">
            <label htmlFor="verify-code" className="text-sm font-medium">
              Verification Code
            </label>
            <input
              id="verify-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              className="flex h-10 w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-center text-lg tracking-widest ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              placeholder="000000"
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex gap-3">
            <button
              onClick={handleVerify}
              disabled={isLoading || code.length !== 6}
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {isLoading ? 'Verifying...' : 'Verify and enable'}
            </button>
            <button
              onClick={handleCancel}
              className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {step === 'disable' && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Enter the 6-digit code from your authenticator app to disable two-factor authentication.
          </p>

          <div className="space-y-2">
            <label htmlFor="disable-code" className="text-sm font-medium">
              Authentication Code
            </label>
            <input
              id="disable-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              className="flex h-10 w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-center text-lg tracking-widest ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              placeholder="000000"
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex gap-3">
            <button
              onClick={handleDisable}
              disabled={isLoading || code.length !== 6}
              className="rounded-md bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
            >
              {isLoading ? 'Disabling...' : 'Disable 2FA'}
            </button>
            <button
              onClick={handleCancel}
              className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </Section>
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
