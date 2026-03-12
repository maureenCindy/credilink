import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth.store'
import { useUiStore } from '@/stores/ui.store'
import { usePlanUsage, useTenantInfo } from '@/hooks/useTenant'
import { useLogout } from '@/hooks/useAuth'
import { usersApi } from '@/api/users.api'
import { staffGroupsApi } from '@/api/staff-groups.api'
import { ROLE_LABELS } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import type { StaffGroup } from '@/types/staff-group.types'
import { SearchInput } from '@/components/common/SearchInput'
import {
  Sun, Moon, Monitor, Pencil, X, Eye, Trash2, Ban, UsersRound, Plus, Filter,
  DollarSign, Bell, Calendar, Hash, FileText, Upload,
} from 'lucide-react'

const TABS = ['My Profile', 'My Workspace', 'Billing', 'Plan Usage', 'Privacy'] as const
type Tab = (typeof TABS)[number]

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<Tab>('My Profile')
  const { data: tenant } = useTenantInfo()

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage your account, workspace, and preferences.
        </p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 overflow-x-auto border-b">
        {TABS.map((tab) => (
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

      {/* Danger Zone */}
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
    </div>
  )
}

/* ─── My Workspace Tab ─── */
const WORKSPACE_TABS = ['Identity', 'Preferences', 'Loan Agreement', 'Staff Groups'] as const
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
      <div className="min-w-0 flex-1 space-y-6">
        {subTab === 'Identity' && <WorkspaceGeneralContent tenant={tenant} />}
        {subTab === 'Preferences' && <WorkspacePreferencesContent tenant={tenant} />}
        {subTab === 'Loan Agreement' && <WorkspaceLoanAgreementContent tenant={tenant} />}
        {subTab === 'Staff Groups' && <WorkspaceStaffGroupsContent />}
      </div>
    </div>
  )
}

function WorkspaceGeneralContent({ tenant }: { tenant: import('@/types/tenant.types').Tenant }) {
  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="mb-4 flex justify-end">
        <button
          className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          title="Edit identity"
        >
          <Pencil className="h-4 w-4" />
        </button>
      </div>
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
    </div>
  )
}

function WorkspacePreferencesContent({ tenant }: { tenant: import('@/types/tenant.types').Tenant }) {
  const currencies = tenant.preferredCurrency ? [tenant.preferredCurrency] : []
  const channels = tenant.notificationChannel
    ? [tenant.notificationChannel.charAt(0) + tenant.notificationChannel.slice(1).toLowerCase()]
    : []

  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="mb-4 flex justify-end">
        <button
          className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          title="Edit preferences"
        >
          <Pencil className="h-4 w-4" />
        </button>
      </div>

      {/* Supported Currencies */}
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

      {/* Notification Channels */}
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

      {/* Formatting */}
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
    </div>
  )
}

function WorkspaceLoanAgreementContent({ tenant }: { tenant: import('@/types/tenant.types').Tenant }) {
  const agreementModeLabels: Record<string, string> = {
    BUILDER_FULL: 'Build & manage agreements in-app',
    BUILDER_TRACK: 'Build in-app, track externally',
    EXTERNAL_TRACK: 'Upload & track external agreements',
  }

  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Document Settings</h3>
        <button
          className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          title="Edit document settings"
        >
          <Pencil className="h-4 w-4" />
        </button>
      </div>
      <hr className="mt-2 mb-3 border-border" />

      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted">
          <FileText className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">Mode</p>
          <p className="mt-0.5 text-sm font-medium">{tenant.agreementMode ? agreementModeLabels[tenant.agreementMode] ?? tenant.agreementMode : 'Not set'}</p>
        </div>
      </div>

      <div className="mt-4 flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted">
          <Upload className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">Allow External Upload</p>
          <p className="mt-0.5 text-sm font-medium">{tenant.allowExternalUpload != null ? (tenant.allowExternalUpload ? 'Yes' : 'No') : 'Not set'}</p>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between">
        <h3 className="text-sm font-semibold">Loan Agreement Templates</h3>
        <button className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90">
          + Add New
        </button>
      </div>
      <hr className="mt-2 mb-3 border-border" />

      <div className="space-y-2">
        {/* Placeholder templates — replace with real data when API is ready */}
        {['Standard Loan Agreement', 'Short-Term Loan Template', 'Investment Agreement'].map((name) => (
          <div key={name} className="flex items-center justify-between rounded-md border px-4 py-3">
            <div className="flex items-center gap-3">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">{name}</span>
            </div>
            <div className="flex items-center gap-1">
              <button className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Edit">
                <Pencil className="h-4 w-4" />
              </button>
              <button className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Preview">
                <Eye className="h-4 w-4" />
              </button>
              <button className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Disable">
                <Ban className="h-4 w-4" />
              </button>
              <button className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive" title="Delete">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function WorkspaceStaffGroupsContent() {
  const [groups, setGroups] = useState<StaffGroup[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const pageSize = 10

  useEffect(() => {
    staffGroupsApi.getAll()
      .then((res) => setGroups(res.data.data))
      .catch(() => toast.error('Failed to load staff groups'))
      .finally(() => setLoading(false))
  }, [])

  const filtered = groups.filter((g) =>
    g.name.toLowerCase().includes(search.toLowerCase())
  )
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const paged = filtered.slice(page * pageSize, (page + 1) * pageSize)

  // Reset to first page when search changes
  useEffect(() => { setPage(0) }, [search])

  if (loading) {
    return <div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div>
  }

  return (
    <div className="space-y-4">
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
        <button className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">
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
                    {group.members.length} member{group.members.length !== 1 ? 's' : ''}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-medium text-green-800 dark:bg-green-900 dark:text-green-200">
                      Active
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="View">
                        <Eye className="h-4 w-4" />
                      </button>
                      <button className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Edit">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive" title="Delete">
                        <Trash2 className="h-4 w-4" />
                      </button>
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

  return (
    <div className="space-y-6">
      {/* Current plan */}
      <Section title="Current Plan">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-lg font-bold">{usage?.tier ?? tenant?.subscriptionTier ?? '-'}</p>
            <p className="text-sm text-muted-foreground">
              {planDescriptions[usage?.tier ?? ''] ?? 'Custom plan'}
            </p>
          </div>
          <button className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            Upgrade plan
          </button>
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
            const pct = r.max > 0 ? Math.min((r.current / r.max) * 100, 100) : 0
            const atLimit = r.current >= r.max
            return (
              <div key={r.label}>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{r.label}</span>
                  <span className={cn('text-muted-foreground', atLimit && 'font-medium text-red-600 dark:text-red-400')}>
                    {r.current} / {r.max}
                  </span>
                </div>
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
              </div>
            )
          })}
        </div>
      </Section>

      {resources.some((r) => r.current >= r.max) && (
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
          Learn how your information is protected when using Tenora, and visit our Privacy Center
          and Privacy Policy for more details.
        </p>
        <div className="space-y-3">
          <a
            href="#"
            className="flex items-center justify-between rounded-lg border p-4 text-sm font-medium transition-colors hover:bg-accent"
          >
            How we protect your data
            <svg className="h-4 w-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </a>
          <a
            href="#"
            className="flex items-center justify-between rounded-lg border p-4 text-sm font-medium transition-colors hover:bg-accent"
          >
            How we use your data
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
