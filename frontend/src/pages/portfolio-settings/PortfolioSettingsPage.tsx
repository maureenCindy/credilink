import { useState, useEffect, useRef, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Users, Paintbrush, FileText, Shield, Plus, Trash2,
  MoreVertical, UserMinus, RefreshCw, ShieldCheck,
  Bell, X, Power, ChevronRight, ListChecks, GitBranch, Lock, Pencil, Download,
  Globe, Package, Coins, ArrowLeft,
} from 'lucide-react'
import { useActivePortfolio, usePortfolioStore } from '@/stores/portfolio.store'
import { useAuthStore } from '@/stores/auth.store'
import { usePermissions } from '@/providers/PermissionProvider'
import { useFocusTrap } from '@/hooks/useFocusTrap'
import { BrandingTab } from '@/pages/settings/tabs/BrandingTab'
import { LoanProductsTab } from './tabs/LoanProductsTab'
import { ApprovalsTab } from './tabs/ApprovalsTab'
import { CURRENCIES } from '@/lib/currency'
import { MONTHS, TIMEZONES, DATE_FORMATS } from '@/lib/constants'
import { portfoliosApi } from '@/api/portfolios.api'
import { usersApi } from '@/api/users.api'
import { cn } from '@/lib/utils'
import { getErrorMessage } from '@/lib/api-error'
import apiClient from '@/api/client'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'
import type { User } from '@/types/auth.types'

type SectionKey =
  | 'localization' | 'budget'
  | 'identity' | 'roles' | 'members'
  | 'loan-products' | 'lifecycle' | 'approvals' | 'task-rules'
  | 'notification-subscriptions'
  | 'documents' | 'data-export'

interface SectionItem {
  key: SectionKey
  label: string
  description: string
  icon: React.ReactNode
}

interface SectionGroup {
  label: string
  items: SectionItem[]
}

const SECTION_GROUPS: SectionGroup[] = [
  {
    label: 'General',
    items: [
      { key: 'localization', label: 'Localization', description: 'Currency, timezone, fiscal year, and date format', icon: <Globe className="h-4 w-4" /> },
      { key: 'budget', label: 'Budget Allocation', description: 'How this portfolio contributes to your overall finances', icon: <Coins className="h-4 w-4" /> },
    ],
  },
  {
    label: 'Identity & Access',
    items: [
      { key: 'identity', label: 'Identity', description: 'Portfolio name, brand color, and logo', icon: <Paintbrush className="h-4 w-4" /> },
      { key: 'roles', label: 'Roles', description: 'Custom roles and feature permissions', icon: <Shield className="h-4 w-4" /> },
      { key: 'members', label: 'Members', description: 'Invite and manage your team', icon: <Users className="h-4 w-4" /> },
    ],
  },
  {
    label: 'Loan Configuration',
    items: [
      { key: 'loan-products', label: 'Loan Products', description: 'Reusable loan templates with default terms', icon: <Package className="h-4 w-4" /> },
      { key: 'lifecycle', label: 'Loan Lifecycle', description: 'Stages and verdict thresholds', icon: <GitBranch className="h-4 w-4" /> },
      { key: 'approvals', label: 'Loan Approvals', description: 'Maker/checker rules and approver roles', icon: <ShieldCheck className="h-4 w-4" /> },
    ],
  },
  {
    label: 'Notifications',
    items: [
      { key: 'notification-subscriptions', label: 'Subscriptions', description: 'Route alerts and reminders to users and roles', icon: <Bell className="h-4 w-4" /> },
    ],
  },
  {
    label: 'Data',
    items: [
      { key: 'documents', label: 'Documents', description: 'Document templates and required files', icon: <FileText className="h-4 w-4" /> },
      { key: 'data-export', label: 'Data Export', description: 'Export configuration and download', icon: <Download className="h-4 w-4" /> },
    ],
  },
]

const HIDDEN_LEGACY_SECTIONS: SectionItem[] = [
  { key: 'task-rules', label: 'Loan Task Rules', description: 'Legacy task automation rules', icon: <ListChecks className="h-4 w-4" /> },
]

const ALL_SECTIONS: SectionItem[] = [
  ...SECTION_GROUPS.flatMap((g) => g.items),
  ...HIDDEN_LEGACY_SECTIONS,
]
const DEFAULT_SECTION: SectionKey = 'localization'

interface Member {
  id: string
  userId: string
  email: string
  firstName: string
  lastName: string
  role: string
  status: string
  isOwner: boolean
  invitedByName: string | null
  joinedAt: string
}

interface PortfolioRoleOption {
  id: string
  name: string
  isSystem: boolean
}

/**
 * Fetches the role names defined for a portfolio. Replaces the old hardcoded
 * `['Admin', 'Finance', 'Loan Officer']` list — those are no longer system roles after the
 * custom-portfolio-roles refactor; the actual list is whatever the Owner has configured.
 *
 * Cached for 5 min. Multiple consumers on the same page share the cache via the same query key.
 */
function usePortfolioRoles(portfolioId: string): PortfolioRoleOption[] {
  const { data } = useQuery({
    queryKey: ['portfolio-role-names', portfolioId],
    queryFn: () => apiClient
      .get<ApiResponse<PortfolioRoleOption[]>>(`/portfolios/${portfolioId}/roles`)
      .then((r) => r.data.data),
    staleTime: 5 * 60 * 1000,
    enabled: !!portfolioId,
  })
  return data ?? []
}

function usePortfolioRoleNames(portfolioId: string): string[] {
  return usePortfolioRoles(portfolioId).map((role) => role.name)
}

export default function PortfolioSettingsPage() {
  const portfolio = useActivePortfolio()
  const navigate = useNavigate()
  const params = useParams<{ section?: string }>()
  const { canAccess, isLoaded } = usePermissions()

  // Page-level IAM gate — `settings` is the entity that gates this whole page. Per-tab
  // gating for *actions* (edit/save/invite/delete) is layered on top inside each section,
  // since 'settings:Edit' is the standard write check while 'settings:View' (canAccess)
  // is enough to land here.
  const canViewSettings = canAccess('settings')

  // null when URL is /portfolio-settings (no section). On mobile this is the menu screen;
  // on desktop the rail still renders and the right pane shows DEFAULT_SECTION's content.
  const activeSection = useMemo<SectionKey | null>(() => {
    const found = ALL_SECTIONS.find((s) => s.key === params.section)
    return found ? found.key : null
  }, [params.section])

  const sectionToRender: SectionKey = activeSection ?? DEFAULT_SECTION
  const meta = ALL_SECTIONS.find((s) => s.key === sectionToRender)!

  const handleSelect = (key: SectionKey) => navigate(`/portfolio-settings/${key}`)
  const handleBack = () => navigate('/portfolio-settings')

  if (isLoaded && !canViewSettings) {
    return (
      <div className="mx-auto mt-12 max-w-md rounded-lg border border-dashed bg-card p-8 text-center">
        <Lock className="mx-auto h-8 w-8 text-muted-foreground/50" />
        <h2 className="mt-4 text-lg font-semibold">Settings access required</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          You don't have permission to view portfolio settings. Ask the portfolio owner to grant the Settings permission.
        </p>
      </div>
    )
  }

  return (
    <div className="w-full">
      <div className="lg:flex lg:gap-8">
        {/* ── Left Rail ── */}
        <aside
          className={cn(
            'lg:w-64 lg:flex-shrink-0',
            activeSection ? 'hidden lg:block' : 'block'
          )}
        >
          <div className="mb-6">
            <div className="mb-1 inline-flex rounded-lg bg-gradient-to-r from-primary/10 to-primary/5 px-3 py-1">
              <p className="text-xs font-semibold text-primary">Active Portfolio</p>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">Portfolio Settings</h1>
            {portfolio && (
              <p className="text-xs text-muted-foreground mt-0.5 truncate">{portfolio.name}</p>
            )}
          </div>

          <nav className="space-y-5">
            {SECTION_GROUPS.map((group) => (
              <div key={group.label}>
                <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                  {group.label}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const isActive =
                      activeSection === item.key ||
                      (!activeSection && item.key === DEFAULT_SECTION)
                    return (
                      <button
                        key={item.key}
                        onClick={() => handleSelect(item.key)}
                        className={cn(
                          'w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors text-left',
                          isActive
                            ? 'bg-primary/10 text-primary font-medium'
                            : 'text-foreground hover:bg-muted'
                        )}
                      >
                        <span className={cn('flex-shrink-0', isActive ? 'text-primary' : 'text-muted-foreground')}>
                          {item.icon}
                        </span>
                        <span className="flex-1">{item.label}</span>
                        <ChevronRight className="h-4 w-4 text-muted-foreground lg:hidden" />
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </nav>
        </aside>

        {/* ── Right Pane / Mobile Detail ── */}
        <main
          className={cn(
            'flex-1 min-w-0',
            !activeSection && 'hidden lg:block'
          )}
        >
          {activeSection && (
            <button
              onClick={handleBack}
              className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4 lg:hidden"
            >
              <ArrowLeft className="h-4 w-4" />
              Settings
            </button>
          )}

          <div className="mb-6">
            <h2 className="text-2xl font-bold tracking-tight">{meta.label}</h2>
            <p className="text-sm text-muted-foreground mt-1">{meta.description}</p>
          </div>

          <div className="rounded-2xl border bg-card shadow-sm">
            <div className="p-6">
              <SectionContent section={sectionToRender} portfolio={portfolio} />
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}

function SectionContent({ section, portfolio }: { section: SectionKey; portfolio: ReturnType<typeof useActivePortfolio> }) {
  // Identity (Branding) reads its own portfolio from the store; everything else needs portfolioId.
  if (section === 'identity') return <BrandingTabWrapper />

  if (!portfolio) {
    return <p className="text-sm text-muted-foreground">No portfolio selected.</p>
  }
  switch (section) {
    case 'localization': return <LocalizationSection />
    case 'budget': return <BudgetAllocationSection />
    case 'roles': return <RolesPermissionsTab portfolioId={portfolio.id} />
    case 'members': return <MembersTab portfolioId={portfolio.id} />
    case 'loan-products': return <LoanProductsTab portfolioId={portfolio.id} />
    case 'lifecycle': return <LoanLifecycleTab portfolioId={portfolio.id} />
    case 'approvals': return <ApprovalsTab portfolioId={portfolio.id} />
    case 'task-rules': return <TaskRulesTab portfolioId={portfolio.id} />
    case 'notification-subscriptions': return <NotificationSubscriptionsTab portfolioId={portfolio.id} />
    case 'documents': return <DocumentTemplatesTab portfolioId={portfolio.id} />
    case 'data-export': return <ExportConfigTab portfolioId={portfolio.id} />
    default: return null
  }
}

/* ─── Localization Section ─── */

function LocalizationSection() {
  const portfolio = useActivePortfolio()
  const fetchPortfolios = usePortfolioStore((s) => s.fetch)
  const { can } = usePermissions()
  // Read-only fallback when the user can view but not edit settings. Matches the page-level
  // gate (`canAccess('settings')`) layered with the action gate ('Edit') for write access.
  const canEdit = can('settings', 'Edit')
  // Portfolio-level fields — the dropped tenant-level versions (tenant.defaultCurrency etc.)
  // are no longer the source of truth.
  const [defaultCurrency, setDefaultCurrency] = useState(portfolio?.defaultCurrency ?? 'USD')
  const [timezone, setTimezone] = useState(portfolio?.timezone ?? 'UTC')
  const [fiscalYearStartMonth, setFiscalYearStartMonth] = useState<number>(portfolio?.fiscalYearStartMonth ?? 1)
  const [dateFormat, setDateFormat] = useState(portfolio?.dateFormat ?? 'DD/MM/YYYY')
  const [saving, setSaving] = useState(false)

  // Sync local form state when the active portfolio changes.
  useEffect(() => {
    if (!portfolio) return
    setDefaultCurrency(portfolio.defaultCurrency ?? 'USD')
    setTimezone(portfolio.timezone ?? 'UTC')
    setFiscalYearStartMonth(portfolio.fiscalYearStartMonth ?? 1)
    setDateFormat(portfolio.dateFormat ?? 'DD/MM/YYYY')
  }, [portfolio?.id, portfolio?.defaultCurrency, portfolio?.timezone, portfolio?.fiscalYearStartMonth, portfolio?.dateFormat])

  if (!portfolio) return <p className="text-sm text-muted-foreground">No portfolio selected.</p>

  const dirty =
    defaultCurrency !== (portfolio.defaultCurrency ?? 'USD') ||
    timezone !== (portfolio.timezone ?? 'UTC') ||
    fiscalYearStartMonth !== (portfolio.fiscalYearStartMonth ?? 1) ||
    dateFormat !== (portfolio.dateFormat ?? 'DD/MM/YYYY')

  const handleSave = async () => {
    setSaving(true)
    try {
      await portfoliosApi.update(portfolio.id, {
        defaultCurrency,
        timezone,
        fiscalYearStartMonth,
        dateFormat,
      })
      await fetchPortfolios({ force: true })
      toast.success('Localization updated')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update localization'))
    } finally {
      setSaving(false)
    }
  }

  const handleReset = () => {
    if (dirty && !window.confirm('Discard unsaved changes?')) return
    setDefaultCurrency(portfolio.defaultCurrency ?? 'USD')
    setTimezone(portfolio.timezone ?? 'UTC')
    setFiscalYearStartMonth(portfolio.fiscalYearStartMonth ?? 1)
    setDateFormat(portfolio.dateFormat ?? 'DD/MM/YYYY')
  }

  return (
    <div className="space-y-5">
      <Field id="loc-currency" label="Currency" hint="Default currency used for new loans in this portfolio">
        <select
          id="loc-currency"
          value={defaultCurrency}
          onChange={(e) => setDefaultCurrency(e.target.value)}
          disabled={!canEdit}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
        >
          {CURRENCIES.map((c) => (
            <option key={c.code} value={c.code}>{c.code} — {c.name} ({c.symbol})</option>
          ))}
        </select>
      </Field>

      <Field id="loc-timezone" label="Timezone" hint="Used for due dates, reminders, and reports">
        <select
          id="loc-timezone"
          value={timezone}
          onChange={(e) => setTimezone(e.target.value)}
          disabled={!canEdit}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
        >
          {TIMEZONES.map((tz) => (
            <option key={tz} value={tz}>{tz.replace(/_/g, ' ')}</option>
          ))}
        </select>
      </Field>

      <Field id="loc-fiscal" label="Fiscal Year Start" hint="Month when this portfolio's fiscal year begins">
        <select
          id="loc-fiscal"
          value={fiscalYearStartMonth}
          onChange={(e) => setFiscalYearStartMonth(parseInt(e.target.value, 10))}
          disabled={!canEdit}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
        >
          {MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>{m}</option>
          ))}
        </select>
      </Field>

      <Field id="loc-date-format" label="Date Format" hint="How dates are displayed throughout the portfolio">
        <select
          id="loc-date-format"
          value={dateFormat}
          onChange={(e) => setDateFormat(e.target.value)}
          disabled={!canEdit}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
        >
          {DATE_FORMATS.map((f) => (
            <option key={f.value} value={f.value}>{f.label}</option>
          ))}
        </select>
      </Field>

      {dirty && canEdit && (
        <div className="flex items-center gap-2 pt-2 border-t">
          <button
            onClick={handleSave}
            disabled={saving}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>
          <button
            onClick={handleReset}
            disabled={saving}
            className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  )
}

function Field({ id, label, hint, children }: { id?: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

/* ─── Budget Allocation Section (wraps existing card) ─── */

function BudgetAllocationSection() {
  const portfolio = useActivePortfolio()
  if (!portfolio) return <p className="text-sm text-muted-foreground">No portfolio selected.</p>
  return (
    <BudgetAllocationCard
      portfolioId={portfolio.id}
      incomeRatio={portfolio.incomeAllocationRatio}
      expenseRatio={portfolio.expenseAllocationRatio}
      benchmarkRate={portfolio.benchmarkRate}
    />
  )
}

/* ─── Members Tab ─── */

export function MembersTab({ portfolioId }: { portfolioId: string }) {
  const queryClient = useQueryClient()
  const { can } = usePermissions()
  // Member admin gates — invite/remove/suspend are write actions on settings.
  const canManageMembers = can('settings', 'Edit')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('')
  const [page, setPage] = useState(0)
  const portfolioRoles = usePortfolioRoleNames(portfolioId)
  // Live roles drive the dropdown — after the PortfolioRoleSeeder work, the default seed
  // contains Admin + Loan Officer. The empty-state below is a real fallback for new portfolios
  // mid-seed, not a hardcoded list.

  // Default the invite-role dropdown to the first available role once they load. Avoids the
  // empty-string state submitting an invite with no role.
  useEffect(() => {
    if (!inviteRole && portfolioRoles.length > 0) setInviteRole(portfolioRoles[0])
  }, [portfolioRoles, inviteRole])

  const membersQuery = useQuery({
    queryKey: ['portfolio-members', portfolioId, page],
    queryFn: () =>
      apiClient
        .get<PaginatedResponse<Member>>(`/portfolios/${portfolioId}/members`, { params: { page, size: 20 } })
        .then((r) => r.data),
  })

  const members = membersQuery.data?.data ?? []
  const pagination = membersQuery.data?.pagination

  const invalidateMembers = () => queryClient.invalidateQueries({ queryKey: ['portfolio-members', portfolioId] })

  const inviteMutation = useMutation({
    mutationFn: (data: { email: string; role: string }) =>
      apiClient.post<ApiResponse<Member>>(`/portfolios/${portfolioId}/members/invite`, data),
    onSuccess: () => { invalidateMembers(); setInviteEmail(''); toast.success('Invitation sent') },
    onError: (err) => { toast.error(getErrorMessage(err, 'Failed to send invitation')) },
  })

  const removeMutation = useMutation({
    mutationFn: (memberId: string) => apiClient.delete<ApiResponse<null>>(`/portfolios/${portfolioId}/members/${memberId}`),
    onSuccess: () => { invalidateMembers(); toast.success('Member removed') },
    onError: (err) => { toast.error(getErrorMessage(err, 'Failed to remove member')) },
  })

  const suspendMutation = useMutation({
    mutationFn: (memberId: string) => apiClient.post<ApiResponse<null>>(`/portfolios/${portfolioId}/members/${memberId}/suspend`),
    onSuccess: () => { invalidateMembers(); toast.success('Member suspended') },
    onError: (err) => { toast.error(getErrorMessage(err, 'Failed to suspend member')) },
  })

  const resendMutation = useMutation({
    mutationFn: (memberId: string) => apiClient.post<ApiResponse<null>>(`/portfolios/${portfolioId}/members/${memberId}/resend-invite`),
    onSuccess: () => { toast.success('Invitation resent') },
    onError: (err) => { toast.error(getErrorMessage(err, 'Failed to resend invitation')) },
  })

  const reassignMutation = useMutation({
    mutationFn: ({ memberId, role }: { memberId: string; role: string }) =>
      apiClient.patch<ApiResponse<null>>(`/portfolios/${portfolioId}/members/${memberId}/role`, { role }),
    onSuccess: () => { invalidateMembers(); toast.success('Role updated') },
    onError: (err) => { toast.error(getErrorMessage(err, 'Failed to update role')) },
  })

  const handleInvite = () => {
    if (!canManageMembers) return
    if (!inviteEmail.includes('@')) return
    if (!inviteRole) {
      toast.error('Pick a role for the invitee')
      return
    }
    inviteMutation.mutate({ email: inviteEmail, role: inviteRole })
  }

  // Confirmation wrappers — these are destructive enough to warrant a guard. window.confirm is
  // intentionally simple here; the role/delete modals in RolesPermissionsTab use full dialogs
  // because they offer richer context. Member remove/suspend are quick reversible decisions.
  const handleSuspend = (memberId: string, displayName: string) => {
    if (!window.confirm(`Suspend ${displayName}? They'll lose access until you re-enable them.`)) return
    suspendMutation.mutate(memberId)
  }
  const handleRemove = (memberId: string, displayName: string) => {
    if (!window.confirm(`Remove ${displayName} from this portfolio? This can't be undone.`)) return
    removeMutation.mutate(memberId)
  }

  return (
    <div className="space-y-5">
      {/* Invite form — gated. Read-only members shouldn't see the invite affordance at all. */}
      {canManageMembers && (
        <div className="rounded-lg border border-border bg-card p-6 space-y-3">
          <h3 className="text-sm font-semibold text-foreground">Invite a team member</h3>
          <p className="text-xs text-muted-foreground">They'll receive an email with a link to join this portfolio.</p>
          <div>
            <label htmlFor="invite-email" className="sr-only">Email address</label>
            <input
              id="invite-email"
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="email@example.com"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              onKeyDown={(e) => { if (e.key === 'Enter') handleInvite() }}
            />
          </div>
          <div className="flex gap-2">
            <label htmlFor="invite-role" className="sr-only">Role</label>
            <select
              id="invite-role"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              disabled={portfolioRoles.length === 0}
              className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
            >
              {portfolioRoles.length === 0 && <option value="">No roles configured</option>}
              {portfolioRoles.map((role) => (
                <option key={role} value={role}>{role}</option>
              ))}
            </select>
            <button
              onClick={handleInvite}
              disabled={!inviteEmail.includes('@') || inviteMutation.isPending || portfolioRoles.length === 0}
              className="flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {inviteMutation.isPending ? 'Sending...' : 'Invite'}
            </button>
          </div>
          {portfolioRoles.length === 0 && (
            <p className="text-xs text-amber-600 dark:text-amber-400">
              No roles configured yet. Add roles under Identity &amp; Access → Roles before inviting members.
            </p>
          )}
        </div>
      )}

      {/* Members list */}
      <div>
        <h3 className="mb-2 text-sm font-semibold text-foreground">
          Members
          {pagination && <span className="ml-1.5 font-normal text-muted-foreground">({pagination.totalElements})</span>}
        </h3>
        <div className="rounded-lg border border-border bg-card divide-y divide-border">
          {membersQuery.isLoading && (
            <p className="px-4 py-3 text-sm text-muted-foreground">Loading members...</p>
          )}
          {membersQuery.isError && !membersQuery.isLoading && (
            <p className="px-4 py-3 text-sm text-red-600">Failed to load members.</p>
          )}
          {!membersQuery.isLoading && !membersQuery.isError && members.map((member) => (
            <MemberRow
              key={member.id}
              member={member}
              availableRoles={portfolioRoles}
              canManage={canManageMembers}
              onSuspend={() => handleSuspend(member.id, `${member.firstName} ${member.lastName}`.trim() || member.email)}
              onRemove={() => handleRemove(member.id, `${member.firstName} ${member.lastName}`.trim() || member.email)}
              onResendInvite={() => resendMutation.mutate(member.id)}
              onReassignRole={(role) => reassignMutation.mutate({ memberId: member.id, role })}
            />
          ))}
          {!membersQuery.isLoading && !membersQuery.isError && members.length === 0 && (
            <p className="px-4 py-3 text-sm text-muted-foreground">No members yet.</p>
          )}
        </div>

        {/* Pagination — Load more */}
        {pagination && !pagination.isLast && (
          <button
            onClick={() => setPage((p) => p + 1)}
            className="mt-3 w-full rounded-md border border-border py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          >
            Load more
          </button>
        )}

        <p className="mt-2 text-xs text-muted-foreground">
          Invite team members to collaborate on this portfolio.
        </p>
      </div>
    </div>
  )
}

/* ─── Reminders Tab ─── */


/* ─── Notification Subscriptions Tab ─── */

type SubscriptionChannel = 'IN_APP' | 'EMAIL' | 'SMS'
type SubscriberType = 'USER' | 'ROLE'
type NotificationEventCategory = 'ALERT' | 'REMINDER'
type NotificationOffsetMode = 'NONE' | 'BEFORE' | 'AFTER'

interface NotificationEventDefinition {
  eventType: string
  label: string
  category: NotificationEventCategory
  offsetMode: NotificationOffsetMode
  defaultOffsetDays?: number | null
}

interface SubscriptionConditions {
  offsetDays?: number | null
}

interface SubscriptionRecipient {
  id: string
  subscriberType: SubscriberType
  subscriberId: string
  label?: string | null
}

interface NotificationSubscription {
  id: string
  portfolioId: string
  name: string
  eventType: string
  channels: SubscriptionChannel[]
  recipients: SubscriptionRecipient[]
  conditions?: SubscriptionConditions | null
  isActive: boolean
  createdAt?: string
  updatedAt?: string
}

interface SubscriptionFormState {
  name: string
  eventType: string
  channels: SubscriptionChannel[]
  userIds: string[]
  roleIds: string[]
  offsetDays: number | null
  isActive: boolean
}

const SUBSCRIPTION_CHANNELS: { value: SubscriptionChannel; label: string }[] = [
  { value: 'IN_APP', label: 'In-app' },
  { value: 'EMAIL', label: 'Email' },
  { value: 'SMS', label: 'SMS' },
]

// Available channels are now constant — the dropped tenant.notificationChannel column
// used to filter to a per-tenant subset, but per-event subscriptions choose their own
// channels at the row level so the gating layer was redundant.
function configuredSubscriptionChannels(): SubscriptionChannel[] {
  return ['IN_APP', 'EMAIL', 'SMS']
}

const emptySubscriptionForm = (): SubscriptionFormState => ({
  name: '',
  eventType: 'TASK_ASSIGNED',
  channels: ['IN_APP'],
  userIds: [],
  roleIds: [],
  offsetDays: null,
  isActive: true,
})

const subscriptionEventLabel = (value: string, events: NotificationEventDefinition[]) =>
  events.find((event) => event.eventType === value)?.label ?? value

function NotificationSubscriptionsTab({ portfolioId }: { portfolioId: string }) {
  const queryClient = useQueryClient()
  const user = useAuthStore((s) => s.user)
  const roles = usePortfolioRoles(portfolioId)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<SubscriptionFormState>(() => emptySubscriptionForm())

  const eventDefinitionsQuery = useQuery({
    queryKey: ['notification-events'],
    queryFn: () => apiClient
      .get<ApiResponse<NotificationEventDefinition[]>>('/notification-events')
      .then((r) => r.data.data),
    staleTime: 10 * 60 * 1000,
  })

  const subscriptionsQuery = useQuery({
    queryKey: ['notification-subscriptions', portfolioId],
    queryFn: () => apiClient
      .get<ApiResponse<NotificationSubscription[]>>(`/portfolios/${portfolioId}/notification-subscriptions`)
      .then((r) => r.data.data),
    enabled: !!portfolioId,
  })

  const usersQuery = useQuery({
    queryKey: ['users', 'notification-subscriptions'],
    queryFn: () => usersApi.getAll({ page: 0, size: 200 }).then((r) => r.data.data),
    staleTime: 5 * 60 * 1000,
  })

  const membersQuery = useQuery({
    queryKey: ['portfolio-members', portfolioId, 'notification-subscriptions'],
    queryFn: () => apiClient
      .get<PaginatedResponse<Member>>(`/portfolios/${portfolioId}/members`, { params: { page: 0, size: 200 } })
      .then((r) => r.data.data),
    enabled: !!portfolioId,
    staleTime: 5 * 60 * 1000,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['notification-subscriptions', portfolioId] })

  const createMutation = useMutation({
    mutationFn: (payload: ReturnType<typeof buildSubscriptionPayload>) =>
      apiClient.post(`/portfolios/${portfolioId}/notification-subscriptions`, payload),
    onSuccess: () => {
      invalidate()
      setEditingId(null)
      setForm(emptySubscriptionForm())
      toast.success('Notification subscription created')
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to create subscription')),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ReturnType<typeof buildSubscriptionPayload> & { isActive?: boolean } }) =>
      apiClient.patch(`/portfolios/${portfolioId}/notification-subscriptions/${id}`, payload),
    onSuccess: () => {
      invalidate()
      setEditingId(null)
      setForm(emptySubscriptionForm())
      toast.success('Notification subscription updated')
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update subscription')),
  })

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiClient.patch(`/portfolios/${portfolioId}/notification-subscriptions/${id}`, { isActive }),
    onSuccess: () => invalidate(),
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update subscription')),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/portfolios/${portfolioId}/notification-subscriptions/${id}`),
    onSuccess: () => { invalidate(); toast.success('Notification subscription deleted') },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to delete subscription')),
  })

  const subscriptions = subscriptionsQuery.data ?? []
  const eventDefinitions = eventDefinitionsQuery.data ?? []
  const availableChannels = useMemo(() => configuredSubscriptionChannels(), [])
  const users = (usersQuery.data ?? []).filter((u) => u.isActive)
  const userRoleById = useMemo(() => {
    const entries = (membersQuery.data ?? []).map((member) => [member.userId, member.isOwner ? 'Owner' : member.role] as const)
    return new Map(entries)
  }, [membersQuery.data])
  const isOwner = user?.role === 'OWNER'

  useEffect(() => {
    setForm((current) => {
      const channels = current.channels.filter((channel) => availableChannels.includes(channel))
      if (channels.length === current.channels.length) return current
      return { ...current, channels: channels.length > 0 ? channels : [availableChannels[0] ?? 'IN_APP'] }
    })
  }, [availableChannels])

  const startCreate = () => {
    const defaultEvent = eventDefinitions.find((event) => event.eventType === 'TASK_ASSIGNED') ?? eventDefinitions[0]
    setEditingId('new')
    const next = formForEvent(defaultEvent?.eventType ?? 'TASK_ASSIGNED', eventDefinitions)
    setForm({ ...next, channels: [availableChannels[0] ?? 'IN_APP'] })
  }

  const startEdit = (subscription: NotificationSubscription) => {
    setEditingId(subscription.id)
    setForm({
      name: subscription.name,
      eventType: subscription.eventType,
      channels: subscription.channels.filter((channel) => availableChannels.includes(channel)),
      userIds: subscription.recipients.filter((r) => r.subscriberType === 'USER').map((r) => r.subscriberId),
      roleIds: subscription.recipients.filter((r) => r.subscriberType === 'ROLE').map((r) => r.subscriberId),
      offsetDays: subscription.conditions?.offsetDays ?? eventDefinitions.find((event) => event.eventType === subscription.eventType)?.defaultOffsetDays ?? null,
      isActive: subscription.isActive,
    })
  }

  const cancelEdit = () => {
    setEditingId(null)
    setForm(emptySubscriptionForm())
  }

  const saveForm = () => {
    const payload = buildSubscriptionPayload(form)
    if (editingId === 'new') {
      createMutation.mutate(payload)
    } else if (editingId) {
      updateMutation.mutate({ id: editingId, payload: { ...payload, isActive: form.isActive } })
    }
  }

  const selectedEvent = eventDefinitions.find((event) => event.eventType === form.eventType)
  const needsOffset = selectedEvent?.offsetMode !== undefined && selectedEvent.offsetMode !== 'NONE'
  const canSave =
    form.name.trim().length > 0 &&
    form.channels.length > 0 &&
    (form.userIds.length + form.roleIds.length) > 0 &&
    (!needsOffset || form.offsetDays != null)
  const isSaving = createMutation.isPending || updateMutation.isPending

  if (!isOwner) {
    return (
      <div className="rounded-lg border border-dashed py-8 text-center">
        <Lock className="mx-auto h-6 w-6 text-muted-foreground/50" />
        <p className="mt-2 text-sm font-medium">Owner access required</p>
        <p className="mt-1 text-xs text-muted-foreground">Only the workspace Owner can manage notification subscriptions.</p>
      </div>
    )
  }

  if (eventDefinitionsQuery.isLoading || subscriptionsQuery.isLoading || usersQuery.isLoading || membersQuery.isLoading) {
    return <p className="text-sm text-muted-foreground">Loading notification subscriptions...</p>
  }

  if (eventDefinitionsQuery.isError || subscriptionsQuery.isError || usersQuery.isError || membersQuery.isError) {
    return <p className="text-sm text-red-600">Failed to load notification subscription settings.</p>
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Notification Subscriptions</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Choose which users or portfolio roles receive event notifications, and the channels used for each event.
          </p>
        </div>
        {editingId !== 'new' && (
          <button
            onClick={startCreate}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            Add subscription
          </button>
        )}
      </div>

      {editingId === 'new' && (
        <SubscriptionEditor
          form={form}
          setForm={setForm}
          users={users}
          userRoleById={userRoleById}
          roles={roles}
          eventDefinitions={eventDefinitions}
          onCancel={cancelEdit}
          onSave={saveForm}
          canSave={canSave}
          isSaving={isSaving}
          availableChannels={availableChannels}
        />
      )}

      <div className="space-y-2">
        {subscriptions.map((subscription) => {
          const isEditing = editingId === subscription.id
          return (
            <div key={subscription.id} className={cn('rounded-lg border bg-card px-4 py-3 transition-opacity', !subscription.isActive && 'opacity-60')}>
              {isEditing ? (
                <SubscriptionEditor
                  form={form}
                  setForm={setForm}
                  users={users}
                  userRoleById={userRoleById}
                  roles={roles}
                  eventDefinitions={eventDefinitions}
                  onCancel={cancelEdit}
                  onSave={saveForm}
	                  canSave={canSave}
	                  isSaving={isSaving}
	                  availableChannels={availableChannels}
	                />
              ) : (
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-foreground">{subscription.name}</p>
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                        {subscriptionEventLabel(subscription.eventType, eventDefinitions)}
                      </span>
                      {subscription.conditions?.offsetDays != null && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                          {offsetSummary(subscription, eventDefinitions)}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {subscription.channels.map((channel) => (
                        <span key={channel} className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-medium text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
                          {channel.replace('_', '-')}
                        </span>
                      ))}
                      <span className="text-[10px] text-muted-foreground mx-0.5">&rarr;</span>
                      {subscription.recipients.map((recipient) => (
                        <span key={recipient.id} className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                          {recipient.label || recipient.subscriberId}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={() => startEdit(subscription)}
                      className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                      title="Edit subscription"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => toggleMutation.mutate({ id: subscription.id, isActive: !subscription.isActive })}
                      className={cn('rounded p-1 transition-colors', subscription.isActive ? 'text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20' : 'text-muted-foreground hover:bg-accent')}
                      title={subscription.isActive ? 'Disable' : 'Enable'}
                    >
                      <Power className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => deleteMutation.mutate(subscription.id)}
                      className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-red-600"
                      title="Delete subscription"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        })}

        {subscriptions.length === 0 && editingId !== 'new' && (
          <div className="rounded-lg border border-dashed border-border py-8 text-center">
            <Bell className="mx-auto h-6 w-6 text-muted-foreground/40" />
            <p className="mt-2 text-sm text-muted-foreground">No notification subscriptions yet.</p>
            <button onClick={startCreate} className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
              <Plus className="h-4 w-4" /> Add subscription
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function buildSubscriptionPayload(form: SubscriptionFormState) {
  return {
    name: form.name.trim(),
    eventType: form.eventType,
    channels: form.channels,
    recipients: [
      ...form.userIds.map((id) => ({ subscriberType: 'USER' as const, subscriberId: id })),
      ...form.roleIds.map((id) => ({ subscriberType: 'ROLE' as const, subscriberId: id })),
    ],
    conditions: form.offsetDays == null ? null : { offsetDays: form.offsetDays },
  }
}

function formForEvent(eventType: string, definitions: NotificationEventDefinition[]): SubscriptionFormState {
  const definition = definitions.find((event) => event.eventType === eventType)
  return {
    ...emptySubscriptionForm(),
    eventType,
    offsetDays: definition?.offsetMode === 'NONE' ? null : definition?.defaultOffsetDays ?? 1,
  }
}

function offsetSummary(subscription: NotificationSubscription, definitions: NotificationEventDefinition[]): string {
  const definition = definitions.find((event) => event.eventType === subscription.eventType)
  const days = subscription.conditions?.offsetDays ?? definition?.defaultOffsetDays ?? 0
  const unit = days === 1 ? 'day' : 'days'
  if (definition?.offsetMode === 'AFTER') return `${days} ${unit} after`
  return `${days} ${unit} before`
}

function SubscriptionEditor({
  form,
  setForm,
  users,
  userRoleById,
  roles,
  eventDefinitions,
  onCancel,
  onSave,
  canSave,
  isSaving,
  availableChannels,
}: {
  form: SubscriptionFormState
  setForm: React.Dispatch<React.SetStateAction<SubscriptionFormState>>
  users: User[]
  userRoleById: Map<string, string>
  roles: PortfolioRoleOption[]
  eventDefinitions: NotificationEventDefinition[]
  onCancel: () => void
  onSave: () => void
  canSave: boolean
  isSaving: boolean
  availableChannels: SubscriptionChannel[]
}) {
  const toggle = <T extends string,>(list: T[], value: T) =>
    list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
  const selectedUsers = users.filter((u) => form.userIds.includes(u.id))
  const selectedEvent = eventDefinitions.find((event) => event.eventType === form.eventType)
  const alertEvents = eventDefinitions.filter((event) => event.category === 'ALERT')
  const reminderEvents = eventDefinitions.filter((event) => event.category === 'REMINDER')

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">Name</label>
          <input
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="e.g. Task assignment alerts"
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">Event type</label>
          <select
            value={form.eventType}
            onChange={(e) => setForm((f) => {
              const next = formForEvent(e.target.value, eventDefinitions)
              return { ...f, eventType: next.eventType, offsetDays: next.offsetDays }
            })}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          >
            {alertEvents.length > 0 && (
              <optgroup label="Alerts">
                {alertEvents.map((event) => (
                  <option key={event.eventType} value={event.eventType}>{event.label}</option>
                ))}
              </optgroup>
            )}
            {reminderEvents.length > 0 && (
              <optgroup label="Reminders">
                {reminderEvents.map((event) => (
                  <option key={event.eventType} value={event.eventType}>{event.label}</option>
                ))}
              </optgroup>
            )}
          </select>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {selectedEvent?.category === 'REMINDER' ? 'Scheduled reminder' : 'Immediate alert'}
          </p>
        </div>
      </div>

      {selectedEvent && selectedEvent.offsetMode !== 'NONE' && (
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            {selectedEvent.offsetMode === 'AFTER' ? 'Days after due date' : 'Days before due date'}
          </label>
          <input
            type="number"
            min={0}
            max={60}
            value={form.offsetDays ?? selectedEvent.defaultOffsetDays ?? 1}
            onChange={(e) => setForm((f) => ({ ...f, offsetDays: parseInt(e.target.value, 10) || 0 }))}
            className="w-full max-w-xs rounded-md border border-border bg-background px-3 py-2 text-sm"
          />
        </div>
      )}

      <div>
        <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Channels</label>
        <div className="mb-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-300">
          Only channels configured in Preferences are available here. These subscriptions will use{' '}
          {availableChannels.map((channel) => SUBSCRIPTION_CHANNELS.find((item) => item.value === channel)?.label ?? channel).join(', ')}.
        </div>
        <div className="flex flex-wrap gap-3">
          {SUBSCRIPTION_CHANNELS.filter((channel) => availableChannels.includes(channel.value)).map((channel) => (
            <label key={channel.value} className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.channels.includes(channel.value)}
                onChange={() => setForm((f) => ({ ...f, channels: toggle(f.channels, channel.value) }))}
                className="h-4 w-4 rounded border-input"
              />
              <span className="text-sm">{channel.label}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Users</label>
          <UserMultiSelectDropdown
            users={users}
            userRoleById={userRoleById}
            selectedIds={form.userIds}
            onChange={(userIds) => setForm((f) => ({ ...f, userIds }))}
          />
          {selectedUsers.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {selectedUsers.slice(0, 4).map((u) => (
                <span key={u.id} className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                  {userDisplayName(u)}
                </span>
              ))}
              {selectedUsers.length > 4 && (
                <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                  +{selectedUsers.length - 4} more
                </span>
              )}
            </div>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Roles</label>
          <div className="max-h-52 space-y-1 overflow-y-auto rounded-md border border-border p-2">
            {roles.length === 0 ? (
              <p className="px-2 py-3 text-xs text-muted-foreground">No roles configured yet.</p>
            ) : roles.map((role) => (
              <label key={role.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-accent">
                <input
                  type="checkbox"
                  checked={form.roleIds.includes(role.id)}
                  onChange={() => setForm((f) => ({ ...f, roleIds: toggle(f.roleIds, role.id) }))}
                  className="h-4 w-4 rounded border-input"
                />
                <span className="text-sm">{role.name}</span>
                {role.isSystem && <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">system</span>}
              </label>
            ))}
          </div>
        </div>
      </div>


      <div className="flex flex-wrap gap-2 pt-1">
        <button
          onClick={onSave}
          disabled={!canSave || isSaving}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {isSaving ? 'Saving...' : 'Save subscription'}
        </button>
        <button onClick={onCancel} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">
          Cancel
        </button>
      </div>
    </div>
  )
}

function userDisplayName(user: User): string {
  return `${user.firstName} ${user.lastName}`.trim() || user.email
}

function UserMultiSelectDropdown({
  users,
  userRoleById,
  selectedIds,
  onChange,
}: {
  users: User[]
  userRoleById: Map<string, string>
  selectedIds: string[]
  onChange: (ids: string[]) => void
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const wrapperRef = useRef<HTMLDivElement>(null)
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    if (open) document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return users
    return users.filter((user) => {
      const haystack = `${userDisplayName(user)} ${user.email}`.toLowerCase()
      return haystack.includes(term)
    })
  }, [search, users])

  const toggleUser = (userId: string) => {
    onChange(selectedSet.has(userId)
      ? selectedIds.filter((id) => id !== userId)
      : [...selectedIds, userId]
    )
  }

  const summary = selectedIds.length === 0
    ? 'Select users'
    : `${selectedIds.length} user${selectedIds.length === 1 ? '' : 's'} selected`

  return (
    <div className="relative" ref={wrapperRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between rounded-md border border-border bg-background px-3 py-2 text-left text-sm hover:bg-accent/50"
      >
        <span className={selectedIds.length === 0 ? 'text-muted-foreground' : 'text-foreground'}>{summary}</span>
        <ChevronRight className={cn('h-4 w-4 text-muted-foreground transition-transform', open && 'rotate-90')} />
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-full rounded-md border border-border bg-popover p-2 shadow-md">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search users..."
            className="mb-2 w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            autoFocus
          />
          <div className="max-h-60 space-y-1 overflow-y-auto">
            {users.length === 0 ? (
              <p className="px-2 py-3 text-xs text-muted-foreground">No active users found.</p>
            ) : filteredUsers.length === 0 ? (
              <p className="px-2 py-3 text-xs text-muted-foreground">No users match your search.</p>
            ) : filteredUsers.map((user) => (
              <label key={user.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-accent">
                <input
                  type="checkbox"
                  checked={selectedSet.has(user.id)}
                  onChange={() => toggleUser(user.id)}
                  className="h-4 w-4 rounded border-input"
                />
                <span className="min-w-0">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate text-sm">{userDisplayName(user)}</span>
                    <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                      {userRoleById.get(user.id) ?? user.role}
                    </span>
                  </span>
                  <span className="block truncate text-[11px] text-muted-foreground">{user.email}</span>
                </span>
              </label>
            ))}
          </div>
          {selectedIds.length > 0 && (
            <div className="mt-2 border-t border-border pt-2">
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                Clear selected users
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

interface TaskRule {
  id: string
  triggerType: string
  daysOffset: number
  cronDayOfMonth: number | null
  loanStatusTrigger: string | null
  taskTitle: string
  taskDescription: string | null
  assigneeRole: string | null
  priority: string
  category: string
  isActive: boolean
}

interface TaskTrigger {
  value: string
  label: string
  desc: string
  hasDays?: boolean
  hasStatus?: boolean
  hasCron?: boolean
}

const TASK_TRIGGERS: readonly TaskTrigger[] = [
  { value: 'REPAYMENT_APPROACHING', label: 'Repayment approaching', desc: 'Days before a repayment is due', hasDays: true },
  { value: 'NEW_LENDER', label: 'New lender added', desc: 'When a lender is added to the portfolio', hasDays: false },
  { value: 'LOAN_STATUS_CHANGED', label: 'Loan status changed', desc: 'When a loan moves to a specific status', hasDays: false, hasStatus: true },
  { value: 'LOAN_MATURITY_APPROACHING', label: 'Loan maturity approaching', desc: 'Days before a loan matures', hasDays: true },
  { value: 'RECURRING', label: 'Recurring monthly', desc: 'Runs on a specific day each month', hasDays: false, hasCron: true },
] as const

const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const
const CATEGORIES = ['repayment', 'document', 'custom'] as const
const PRIORITY_COLORS: Record<string, string> = {
  LOW: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
  MEDIUM: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  HIGH: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  URGENT: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
}

function triggerDescription(rule: TaskRule): string {
  const trigger = TASK_TRIGGERS.find((t) => t.value === rule.triggerType)
  if (!trigger) return rule.triggerType
  if (rule.triggerType === 'REPAYMENT_APPROACHING') return `${rule.daysOffset} days before repayment due`
  if (rule.triggerType === 'LOAN_MATURITY_APPROACHING') return `${rule.daysOffset} days before loan maturity`
  if (rule.triggerType === 'RECURRING') return `Monthly on day ${rule.cronDayOfMonth ?? 1}`
  if (rule.triggerType === 'LOAN_STATUS_CHANGED') return `When loan status → ${rule.loanStatusTrigger ?? '?'}`
  return trigger.label
}

function TaskRulesTab({ portfolioId }: { portfolioId: string }) {
  const queryClient = useQueryClient()
  const { can } = usePermissions()
  const canEdit = can('settings', 'Edit')
  const portfolioRoles = usePortfolioRoleNames(portfolioId)
  const [adding, setAdding] = useState(false)
  // Default the assignee role to the first live role rather than the hardcoded 'Loan Officer'.
  // After PortfolioRoleSeeder, that's still the standard seed but we should not assume it.
  const [form, setForm] = useState({
    triggerType: 'REPAYMENT_APPROACHING',
    daysOffset: 14,
    cronDayOfMonth: 1,
    loanStatusTrigger: 'CLOSED',
    taskTitle: '',
    taskDescription: '',
    assigneeRole: '',
    priority: 'MEDIUM',
    category: 'custom',
  })

  // Default assigneeRole once the live roles load. Avoids submitting an empty string.
  // KNOWN GAP (per docs/roadmap/todo.md): assigneeRole has no cascade on rename/delete in the
  // backend yet. UI treats it as a snapshot at creation time — there's no inline rename here,
  // and deletion of the underlying role won't visibly update existing rules. We surface the
  // role as a static badge in the rules list rather than pretending it's editable.
  useEffect(() => {
    if (!form.assigneeRole && portfolioRoles.length > 0) {
      setForm((f) => ({ ...f, assigneeRole: portfolioRoles[0] }))
    }
  }, [portfolioRoles, form.assigneeRole])

  const rulesQuery = useQuery({
    queryKey: ['task-rules', portfolioId],
    queryFn: () => apiClient.get<ApiResponse<TaskRule[]>>(`/portfolios/${portfolioId}/task-rules`).then((r) => r.data.data),
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['task-rules', portfolioId] })

  const createMutation = useMutation({
    mutationFn: (data: typeof form) => apiClient.post(`/portfolios/${portfolioId}/task-rules`, data),
    onSuccess: () => { invalidate(); setAdding(false); setForm((f) => ({ ...f, taskTitle: '', taskDescription: '' })); toast.success('Rule created') },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to create rule')),
  })

  const toggleMutation = useMutation({
    mutationFn: ({ ruleId, isActive }: { ruleId: string; isActive: boolean }) =>
      apiClient.patch(`/portfolios/${portfolioId}/task-rules/${ruleId}`, { isActive }),
    onSuccess: () => invalidate(),
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update rule')),
  })

  const deleteMutation = useMutation({
    mutationFn: (ruleId: string) => apiClient.delete(`/portfolios/${portfolioId}/task-rules/${ruleId}`),
    onSuccess: () => { invalidate(); toast.success('Rule deleted') },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to delete rule')),
  })

  const handleDelete = (rule: TaskRule) => {
    if (!window.confirm(`Delete the rule "${rule.taskTitle}"? This can't be undone.`)) return
    deleteMutation.mutate(rule.id)
  }

  const rules = rulesQuery.data ?? []
  const triggerMeta = TASK_TRIGGERS.find((t) => t.value === form.triggerType)

  if (rulesQuery.isLoading) return <p className="text-sm text-muted-foreground">Loading...</p>
  if (rulesQuery.isError) return <p className="text-sm text-red-600">Failed to load task rules.</p>

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-semibold text-foreground">Task Automation Rules</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Automate task creation based on portfolio events. When a trigger fires, the system creates a task with the details you define.
        </p>
      </div>

      {/* Rules list */}
      <div className="space-y-2">
        {rules.map((rule) => (
          <div key={rule.id} className={cn('rounded-lg border bg-card px-4 py-3 transition-opacity', !rule.isActive && 'opacity-50')}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium">{rule.taskTitle}</p>
                  <span className={cn('rounded px-1.5 py-0.5 text-[10px] font-medium', PRIORITY_COLORS[rule.priority] ?? PRIORITY_COLORS.MEDIUM)}>
                    {rule.priority}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">{triggerDescription(rule)}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">{rule.assigneeRole}</span>
                  <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">{rule.category}</span>
                </div>
                {rule.taskDescription && (
                  <p className="mt-1.5 text-[11px] text-muted-foreground/70 line-clamp-2">{rule.taskDescription}</p>
                )}
              </div>
              {canEdit && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => toggleMutation.mutate({ ruleId: rule.id, isActive: !rule.isActive })}
                    className={cn('rounded p-1 transition-colors', rule.isActive ? 'text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20' : 'text-muted-foreground hover:bg-accent')}
                    aria-label={rule.isActive ? `Disable rule ${rule.taskTitle}` : `Enable rule ${rule.taskTitle}`}
                  >
                    <Power className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    onClick={() => handleDelete(rule)}
                    className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-red-600"
                    aria-label={`Delete rule ${rule.taskTitle}`}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}

        {rules.length === 0 && (
          <div className="rounded-lg border border-dashed border-border py-6 text-center">
            <ListChecks className="mx-auto h-6 w-6 text-muted-foreground/40" />
            <p className="mt-2 text-sm text-muted-foreground">No task rules yet. Add one to automate task creation.</p>
          </div>
        )}
      </div>

      {/* Add rule form — gated on edit permission */}
      {adding && canEdit ? (
        <div className="rounded-lg border border-border bg-card p-4 space-y-4">
          <h4 className="text-sm font-semibold">New task rule</h4>

          {/* Trigger */}
          <div>
            <label htmlFor="task-rule-trigger" className="mb-1.5 block text-xs font-medium text-muted-foreground">When</label>
            <select
              id="task-rule-trigger"
              value={form.triggerType}
              onChange={(e) => setForm((f) => ({ ...f, triggerType: e.target.value }))}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            >
              {TASK_TRIGGERS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
            {triggerMeta && <p className="mt-1 text-[11px] text-muted-foreground">{triggerMeta.desc}</p>}
          </div>

          {/* Trigger-specific fields */}
          <div className="grid gap-3 sm:grid-cols-2">
            {triggerMeta?.hasDays && (
              <div>
                <label htmlFor="task-rule-days" className="mb-1 block text-xs font-medium text-muted-foreground">Days before</label>
                <input id="task-rule-days" type="number" min={1} max={90} value={form.daysOffset} onChange={(e) => setForm((f) => ({ ...f, daysOffset: parseInt(e.target.value) || 1 }))} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
              </div>
            )}
            {triggerMeta?.hasCron && (
              <div>
                <label htmlFor="task-rule-day-of-month" className="mb-1 block text-xs font-medium text-muted-foreground">Day of month</label>
                <input id="task-rule-day-of-month" type="number" min={1} max={28} value={form.cronDayOfMonth} onChange={(e) => setForm((f) => ({ ...f, cronDayOfMonth: parseInt(e.target.value) || 1 }))} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
              </div>
            )}
            {triggerMeta?.hasStatus && (
              <div>
                <label htmlFor="task-rule-status" className="mb-1 block text-xs font-medium text-muted-foreground">When status becomes</label>
                <select id="task-rule-status" value={form.loanStatusTrigger} onChange={(e) => setForm((f) => ({ ...f, loanStatusTrigger: e.target.value }))} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm">
                  <option value="CLOSED">Closed</option>
                  <option value="ACTIVE">Active</option>
                  <option value="DRAFT">Draft</option>
                </select>
              </div>
            )}
          </div>

          {/* Task details */}
          <div>
            <label htmlFor="task-rule-title" className="mb-1 block text-xs font-medium text-muted-foreground">Task title</label>
            <input id="task-rule-title" type="text" value={form.taskTitle} onChange={(e) => setForm((f) => ({ ...f, taskTitle: e.target.value }))} placeholder="e.g. Follow up on upcoming repayment" className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
          </div>

          <div>
            <label htmlFor="task-rule-description" className="mb-1 block text-xs font-medium text-muted-foreground">Description (optional)</label>
            <textarea id="task-rule-description" value={form.taskDescription} onChange={(e) => setForm((f) => ({ ...f, taskDescription: e.target.value }))} placeholder="What should the assignee do?" rows={2} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm resize-none" />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="task-rule-assignee" className="mb-1 block text-xs font-medium text-muted-foreground">Assign to role</label>
              <select id="task-rule-assignee" value={form.assigneeRole} onChange={(e) => setForm((f) => ({ ...f, assigneeRole: e.target.value }))} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm">
                {portfolioRoles.length === 0 && <option value="">No roles configured</option>}
                {portfolioRoles.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
              <p className="mt-1 text-[10px] text-muted-foreground/70">
                Snapshot at creation. Renaming or deleting this role later won't update existing rules.
              </p>
            </div>
            <div>
              <label htmlFor="task-rule-priority" className="mb-1 block text-xs font-medium text-muted-foreground">Priority</label>
              <select id="task-rule-priority" value={form.priority} onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm">
                {PRIORITIES.map((p) => <option key={p} value={p}>{p.charAt(0) + p.slice(1).toLowerCase()}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="task-rule-category" className="mb-1 block text-xs font-medium text-muted-foreground">Category</label>
              <select id="task-rule-category" value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm">
                {CATEGORIES.map((c) => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
              </select>
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            <button
              onClick={() => createMutation.mutate(form)}
              disabled={!form.taskTitle.trim() || !form.assigneeRole || createMutation.isPending}
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {createMutation.isPending ? 'Creating...' : 'Create rule'}
            </button>
            <button onClick={() => setAdding(false)} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">Cancel</button>
          </div>
        </div>
      ) : canEdit ? (
        <button onClick={() => setAdding(true)} className="flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
          <Plus className="h-4 w-4" aria-hidden="true" /> Add task rule
        </button>
      ) : null}
    </div>
  )
}

/* ─── Roles & Permissions Tab ─── */

interface RoleData {
  id: string
  name: string
  description: string | null
  isSystem: boolean
  permissions: Record<string, any>
}

interface ResourceSchema {
  key: string
  label: string
  actions: { key: string; label: string; description: string }[]
  fields: { key: string; label: string; description: string; defaultTier: string; isSensitive?: boolean }[]
}

const VISIBILITY_OPTIONS = {
  hidden: { label: 'Hidden', backendValue: 'hidden' },
  masked: { label: 'Masked', backendValue: 'reference' },
  visible: { label: 'Visible', backendValue: 'full' },
} as const

type VisibilityKey = keyof typeof VISIBILITY_OPTIONS

function tierToVisibility(tier: string): VisibilityKey {
  if (tier === 'hidden') return 'hidden'
  if (tier === 'reference') return 'masked'
  return 'visible'
}

interface RoleTemplate {
  key: string
  name: string
  description: string
  permissions: Record<string, any>
}

export function RolesPermissionsTab({ portfolioId }: { portfolioId: string }) {
  const queryClient = useQueryClient()
  const { can } = usePermissions()
  const canEdit = can('settings', 'Edit')
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null)
  const [expandedResource, setExpandedResource] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [localPerms, setLocalPerms] = useState<Record<string, any>>({})
  const [initialized, setInitialized] = useState(false)
  // Role-management UI state
  const [showAddRoleModal, setShowAddRoleModal] = useState(false)
  const [renamingRoleId, setRenamingRoleId] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState({ name: '', description: '' })
  const [deleteConfirmRoleId, setDeleteConfirmRoleId] = useState<string | null>(null)

  const rolesQuery = useQuery({
    queryKey: ['portfolio-roles', portfolioId],
    queryFn: () => apiClient.get<ApiResponse<RoleData[]>>(`/portfolios/${portfolioId}/roles`).then((r) => r.data.data),
  })

  const schemaQuery = useQuery({
    queryKey: ['portfolio-roles-schema', portfolioId],
    queryFn: () => apiClient.get<ApiResponse<ResourceSchema[]>>(`/portfolios/${portfolioId}/roles/schema`).then((r) => r.data.data),
  })

  const saveMutation = useMutation({
    mutationFn: ({ roleId, permissions }: { roleId: string; permissions: Record<string, any> }) =>
      apiClient.patch(`/portfolios/${portfolioId}/roles/${roleId}/permissions`, { permissions }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portfolio-roles', portfolioId] })
      setDirty(false)
      toast.success('Permissions saved')
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save')),
  })

  const templatesQuery = useQuery({
    queryKey: ['portfolio-role-templates', portfolioId],
    queryFn: () => apiClient.get<ApiResponse<RoleTemplate[]>>(`/portfolios/${portfolioId}/roles/templates`).then((r) => r.data.data),
  })

  const createMutation = useMutation({
    mutationFn: (body: { name: string; description?: string; templateKey?: string }) =>
      apiClient.post<ApiResponse<RoleData>>(`/portfolios/${portfolioId}/roles`, body).then((r) => r.data.data),
    onSuccess: (newRole) => {
      queryClient.invalidateQueries({ queryKey: ['portfolio-roles', portfolioId] })
      setShowAddRoleModal(false)
      setSelectedRoleId(newRole.id)
      toast.success('Role created')
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to create role')),
  })

  const renameMutation = useMutation({
    mutationFn: ({ roleId, name, description }: { roleId: string; name?: string; description?: string }) =>
      apiClient.patch<ApiResponse<RoleData>>(`/portfolios/${portfolioId}/roles/${roleId}`, { name, description }).then((r) => r.data.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portfolio-roles', portfolioId] })
      setRenamingRoleId(null)
      toast.success('Role updated')
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to rename role')),
  })

  const deleteMutation = useMutation({
    mutationFn: (roleId: string) =>
      apiClient.delete(`/portfolios/${portfolioId}/roles/${roleId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portfolio-roles', portfolioId] })
      setDeleteConfirmRoleId(null)
      // If the deleted role was selected, clear selection so the next render picks a fresh one.
      setSelectedRoleId(null)
      setInitialized(false)
      toast.success('Role deleted')
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to delete role')),
  })

  const roles = rolesQuery.data ?? []
  const schema = schemaQuery.data ?? []

  // Auto-select first role once data loads
  useEffect(() => {
    if (roles.length > 0 && !initialized) {
      const first = roles[0]
      setSelectedRoleId(first.id)
      setLocalPerms(JSON.parse(JSON.stringify(first.permissions)))
      setInitialized(true)
    }
  }, [roles, initialized])

  const selectedRole = roles.find((r) => r.id === selectedRoleId)

  const selectRole = (roleId: string) => {
    const role = roles.find((r) => r.id === roleId)
    if (role) {
      setSelectedRoleId(roleId)
      setLocalPerms(JSON.parse(JSON.stringify(role.permissions)))
      setDirty(false)
      setExpandedResource(null)
    }
  }

  const getResourcePerms = (resourceKey: string): { enabled: boolean; actions: string[]; fieldVisibility: Record<string, string> } => {
    const rp = localPerms[resourceKey] as any
    return {
      enabled: rp?.enabled ?? false,
      actions: rp?.actions ?? [],
      fieldVisibility: rp?.fieldVisibility ?? {},
    }
  }

  const toggleResourceEnabled = (resourceKey: string) => {
    if (!canEdit) return
    const current = getResourcePerms(resourceKey)
    setLocalPerms((prev) => ({ ...prev, [resourceKey]: { ...prev[resourceKey], enabled: !current.enabled } }))
    setDirty(true)
  }

  const toggleAction = (resourceKey: string, actionKey: string) => {
    if (!canEdit) return
    const current = getResourcePerms(resourceKey)
    const actions = current.actions.includes(actionKey)
      ? current.actions.filter((a) => a !== actionKey)
      : [...current.actions, actionKey]
    setLocalPerms((prev) => ({ ...prev, [resourceKey]: { ...prev[resourceKey], enabled: true, actions } }))
    setDirty(true)
  }

  const setFieldTier = (resourceKey: string, fieldKey: string, tier: string) => {
    if (!canEdit) return
    const current = getResourcePerms(resourceKey)
    const fv = { ...current.fieldVisibility, [fieldKey]: tier }
    setLocalPerms((prev) => ({ ...prev, [resourceKey]: { ...prev[resourceKey], fieldVisibility: fv } }))
    setDirty(true)
  }

  if (rolesQuery.isLoading || schemaQuery.isLoading) return <p className="text-sm text-muted-foreground">Loading...</p>
  if (rolesQuery.isError || schemaQuery.isError) return <p className="text-sm text-red-600">Failed to load roles &amp; permissions.</p>

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-sm font-semibold text-foreground">Roles & Permissions</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Configure what each role can access. Select a role, then toggle resources, actions, and field visibility.
          These are your account-level defaults — changes apply to all portfolios.
        </p>
      </div>

      {/* Role selector — system roles show a lock; custom roles get edit + delete icons.
          + Add Role button at the end opens the template-picker modal. */}
      <div className="flex flex-wrap items-center gap-2">
        {roles.map((role) => {
          const isSelected = selectedRoleId === role.id
          return (
            <div
              key={role.id}
              className={cn(
                'group inline-flex items-center gap-1 rounded-full px-1 py-0.5 transition-colors',
                isSelected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
              )}
            >
              <button
                onClick={() => selectRole(role.id)}
                className="rounded-full px-2.5 py-1 text-xs font-medium"
              >
                {role.name}
              </button>
              {role.isSystem ? (
                <Lock className={cn('h-3 w-3 mr-1.5', isSelected ? 'text-primary-foreground/70' : 'text-muted-foreground/60')} aria-label="System role" />
              ) : canEdit ? (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setRenamingRoleId(role.id)
                      setRenameDraft({ name: role.name, description: role.description ?? '' })
                    }}
                    className={cn(
                      'rounded-full p-1 opacity-0 transition-opacity group-hover:opacity-100',
                      isSelected ? 'hover:bg-primary-foreground/20' : 'hover:bg-foreground/10'
                    )}
                    aria-label={`Rename ${role.name}`}
                  >
                    <Pencil className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setDeleteConfirmRoleId(role.id)
                    }}
                    className={cn(
                      'mr-0.5 rounded-full p-1 opacity-0 transition-opacity group-hover:opacity-100',
                      isSelected ? 'hover:bg-destructive/30 text-primary-foreground' : 'hover:bg-destructive/15 hover:text-destructive'
                    )}
                    aria-label={`Delete ${role.name}`}
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </button>
                </>
              ) : null}
            </div>
          )
        })}
        {canEdit && (
          <button
            type="button"
            onClick={() => setShowAddRoleModal(true)}
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-input px-3 py-1.5 text-xs font-medium text-muted-foreground hover:border-primary hover:text-primary"
          >
            <Plus className="h-3 w-3" aria-hidden="true" /> Add role
          </button>
        )}
      </div>

      {showAddRoleModal && (
        <AddRoleModal
          templates={templatesQuery.data ?? []}
          isPending={createMutation.isPending}
          onCancel={() => setShowAddRoleModal(false)}
          onCreate={(body) => createMutation.mutate(body)}
        />
      )}

      {renamingRoleId && (() => {
        const target = roles.find((r) => r.id === renamingRoleId)
        if (!target) return null
        return (
          <RenameRoleModal
            initialName={renameDraft.name}
            initialDescription={renameDraft.description}
            isPending={renameMutation.isPending}
            onCancel={() => setRenamingRoleId(null)}
            onSave={(name, description) => renameMutation.mutate({ roleId: renamingRoleId, name, description })}
          />
        )
      })()}

      {deleteConfirmRoleId && (() => {
        const target = roles.find((r) => r.id === deleteConfirmRoleId)
        if (!target) return null
        return (
          <DeleteRoleConfirm
            roleName={target.name}
            isPending={deleteMutation.isPending}
            onCancel={() => setDeleteConfirmRoleId(null)}
            onConfirm={() => deleteMutation.mutate(deleteConfirmRoleId)}
          />
        )
      })()}

      {selectedRole && (
        <>
          <div className="rounded-lg border bg-card px-4 py-3">
            <p className="text-sm font-medium">{selectedRole.name}</p>
            <p className="text-xs text-muted-foreground">{selectedRole.description || 'No description'}</p>
          </div>

          {/* Resources */}
          <div className="space-y-2">
            {schema.map((resource) => {
              const rp = getResourcePerms(resource.key)
              const isExpanded = expandedResource === resource.key
              const actionCount = rp.actions.length
              const totalActions = resource.actions.length

              return (
                <div key={resource.key} className={cn('rounded-lg border bg-card transition-opacity', !rp.enabled && 'opacity-50')}>
                  {/* Resource header */}
                  <div className="flex items-center justify-between px-4 py-3">
                    <button onClick={() => setExpandedResource(isExpanded ? null : resource.key)} className="flex flex-1 items-center gap-2 text-left">
                      <ChevronRight className={cn('h-3.5 w-3.5 text-muted-foreground transition-transform', isExpanded && 'rotate-90')} />
                      <p className="text-sm font-medium">{resource.label}</p>
                      {rp.enabled ? (
                        <span className="text-[10px] text-muted-foreground">
                          {actionCount}/{totalActions} actions
                        </span>
                      ) : (
                        <span className="text-[10px] text-muted-foreground">off</span>
                      )}
                    </button>
                    <button
                      onClick={() => toggleResourceEnabled(resource.key)}
                      className={cn(
                        'relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors',
                        rp.enabled ? 'bg-primary' : 'bg-muted'
                      )}
                      role="switch"
                      aria-checked={rp.enabled}
                    >
                      <span className={cn('pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform', rp.enabled ? 'translate-x-4' : 'translate-x-0')} />
                    </button>
                  </div>

                  {/* Expanded: actions + fields */}
                  {isExpanded && (
                    <div className="border-t border-border px-4 py-3 space-y-4">
                      {/* Actions */}
                      <div>
                        <p className="mb-2 text-xs font-medium text-muted-foreground">Actions</p>
                        <div className="flex flex-wrap gap-2">
                          {resource.actions.map((action) => {
                            const active = rp.actions.includes(action.key)
                            return (
                              <button
                                key={action.key}
                                onClick={() => toggleAction(resource.key, action.key)}
                                title={action.description}
                                className={cn(
                                  'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                                  active
                                    ? 'border-primary bg-primary/10 text-primary'
                                    : 'border-border text-muted-foreground hover:border-primary/50 hover:text-foreground'
                                )}
                              >
                                {action.label}
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      {/* Field visibility */}
                      {resource.fields.length > 0 && (
                        <div>
                          <p className="mb-2 text-xs font-medium text-muted-foreground">Field Visibility</p>
                          <p className="mb-3 text-[11px] text-muted-foreground/70">
                            Control which fields this role can see. Sensitive fields (shield icon) can also be masked.
                          </p>
                          <div className="space-y-1.5">
                            {resource.fields.map((field) => {
                              const rawTier = rp.fieldVisibility[field.key] || field.defaultTier
                              const currentVis = tierToVisibility(rawTier)
                              const isSensitive = field.isSensitive ?? false
                              const options: VisibilityKey[] = isSensitive ? ['hidden', 'masked', 'visible'] : ['hidden', 'visible']

                              return (
                                <div key={field.key} className={cn('flex items-center justify-between rounded-md px-3 py-2', currentVis === 'hidden' ? 'bg-red-50/50 dark:bg-red-900/5' : '')}>
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-medium text-muted-foreground">{field.label}</span>
                                    {isSensitive && (
                                      <svg className="h-3 w-3 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-1">
                                    {options.map((optKey) => {
                                      const opt = VISIBILITY_OPTIONS[optKey]
                                      const isActive = currentVis === optKey
                                      return (
                                        <button
                                          key={optKey}
                                          onClick={() => setFieldTier(resource.key, field.key, opt.backendValue)}
                                          className={cn(
                                            'rounded-md px-2.5 py-1 text-[10px] font-medium transition-all',
                                            isActive && optKey === 'hidden' && 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
                                            isActive && optKey === 'masked' && 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
                                            isActive && optKey === 'visible' && 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
                                            !isActive && 'text-muted-foreground/50 hover:bg-accent hover:text-muted-foreground',
                                          )}
                                        >
                                          {opt.label}
                                        </button>
                                      )
                                    })}
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Save button */}
          {dirty && (
            <div className="sticky bottom-0 flex items-center gap-3 rounded-lg border bg-card px-4 py-3 shadow-md">
              <p className="flex-1 text-xs text-muted-foreground">You have unsaved changes to <span className="font-medium text-foreground">{selectedRole.name}</span></p>
              <button
                onClick={() => { if (selectedRoleId) selectRole(selectedRoleId) }}
                className="rounded-md border border-input px-3 py-1.5 text-xs font-medium hover:bg-accent"
              >
                Discard
              </button>
              <button
                onClick={() => { if (selectedRoleId) saveMutation.mutate({ roleId: selectedRoleId, permissions: localPerms }) }}
                disabled={saveMutation.isPending}
                className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {saveMutation.isPending ? 'Saving...' : 'Save permissions'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

/* ─── Role-management modals ─── */

function AddRoleModal({
  templates, isPending, onCancel, onCreate,
}: {
  templates: RoleTemplate[]
  isPending: boolean
  onCancel: () => void
  onCreate: (body: { name: string; description?: string; templateKey?: string }) => void
}) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [templateKey, setTemplateKey] = useState<string>('')
  const canSubmit = name.trim().length > 0 && !isPending
  const dirty = name.trim().length > 0 || description.trim().length > 0 || templateKey.length > 0
  // Focus trap on the modal panel — keeps Tab/Shift+Tab cycling inside the dialog.
  const panelRef = useFocusTrap<HTMLDivElement>(true)
  const titleId = 'add-role-modal-title'

  // When a template is picked, pre-fill name + description so the user sees what they're creating.
  // They can override either before submitting.
  const onTemplateChange = (key: string) => {
    setTemplateKey(key)
    if (key) {
      const t = templates.find((x) => x.key === key)
      if (t) {
        if (!name.trim()) setName(t.name)
        if (!description.trim()) setDescription(t.description)
      }
    }
  }

  const handleCancel = () => {
    if (dirty && !window.confirm('Discard your draft role?')) return
    onCancel()
  }

  // Esc to close — natural keyboard exit. Mirrors window.confirm for dirty drafts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') handleCancel() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty])

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/30 p-4 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) handleCancel() }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative my-12 w-full max-w-lg animate-in fade-in slide-in-from-bottom-4 duration-200 rounded-xl border bg-card p-6 shadow-lg"
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 id={titleId} className="text-lg font-semibold">Add Role</h2>
            <p className="mt-1 text-sm text-muted-foreground">Create a custom role from scratch or start from a template.</p>
          </div>
          <button onClick={handleCancel} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted" aria-label="Close">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label htmlFor="add-role-template" className="mb-1 block text-sm font-medium">Start from</label>
            <select
              id="add-role-template"
              value={templateKey}
              onChange={(e) => onTemplateChange(e.target.value)}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Empty (configure permissions yourself)</option>
              {templates.map((t) => (
                <option key={t.key} value={t.key}>{t.name}</option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Templates seed sensible defaults you can edit afterwards. Repayments Officer and Loan Officer
              maintain separation of duties — pick neither to start blank.
            </p>
          </div>
          <div>
            <label htmlFor="add-role-name" className="mb-1 block text-sm font-medium">Name</label>
            <input
              id="add-role-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={50}
              autoFocus
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              placeholder="e.g. Branch Manager"
            />
          </div>
          <div>
            <label htmlFor="add-role-description" className="mb-1 block text-sm font-medium">Description <span className="font-normal text-muted-foreground/60">(optional)</span></label>
            <textarea
              id="add-role-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              placeholder="What does this role do?"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2 border-t pt-4">
          <button type="button" onClick={handleCancel} className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted">Cancel</button>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => onCreate({
              name: name.trim(),
              description: description.trim() || undefined,
              templateKey: templateKey || undefined,
            })}
            className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {isPending ? 'Creating…' : 'Create role'}
          </button>
        </div>
      </div>
    </div>
  )
}

function RenameRoleModal({
  initialName, initialDescription, isPending, onCancel, onSave,
}: {
  initialName: string
  initialDescription: string
  isPending: boolean
  onCancel: () => void
  onSave: (name: string, description: string) => void
}) {
  const [name, setName] = useState(initialName)
  const [description, setDescription] = useState(initialDescription)
  const dirty = name.trim() !== initialName.trim() || description.trim() !== initialDescription.trim()
  const panelRef = useFocusTrap<HTMLDivElement>(true)
  const titleId = 'rename-role-modal-title'

  const handleCancel = () => {
    if (dirty && !window.confirm('Discard unsaved changes?')) return
    onCancel()
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') handleCancel() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty])

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/30 p-4 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) handleCancel() }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative my-12 w-full max-w-lg animate-in fade-in slide-in-from-bottom-4 duration-200 rounded-xl border bg-card p-6 shadow-lg"
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 id={titleId} className="text-lg font-semibold">Edit Role</h2>
            <p className="mt-1 text-sm text-muted-foreground">Display name + description only. Permissions are edited in the main panel.</p>
          </div>
          <button onClick={handleCancel} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted" aria-label="Close">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label htmlFor="rename-role-name" className="mb-1 block text-sm font-medium">Name</label>
            <input
              id="rename-role-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={50}
              autoFocus
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="rename-role-description" className="mb-1 block text-sm font-medium">Description <span className="font-normal text-muted-foreground/60">(optional)</span></label>
            <textarea
              id="rename-role-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2 border-t pt-4">
          <button type="button" onClick={handleCancel} className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted">Cancel</button>
          <button
            type="button"
            disabled={!dirty || isPending || !name.trim()}
            onClick={() => onSave(name.trim(), description.trim())}
            className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {isPending ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}

function DeleteRoleConfirm({
  roleName, isPending, onCancel, onConfirm,
}: {
  roleName: string
  isPending: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const panelRef = useFocusTrap<HTMLDivElement>(true)
  const titleId = 'delete-role-confirm-title'

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/30 p-4 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onCancel() }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative my-20 w-full max-w-md animate-in fade-in slide-in-from-bottom-4 duration-200 rounded-xl border bg-card p-6 shadow-lg"
      >
        <h2 id={titleId} className="text-lg font-semibold">Delete role?</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          You're about to delete <strong>{roleName}</strong>. If any members are still assigned to this role,
          the server will block the delete and ask you to reassign them first.
        </p>
        <div className="mt-6 flex justify-end gap-2 border-t pt-4">
          <button type="button" onClick={onCancel} className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted">Cancel</button>
          <button
            type="button"
            disabled={isPending}
            onClick={onConfirm}
            className="inline-flex h-9 items-center rounded-md bg-destructive px-4 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
          >
            {isPending ? 'Deleting…' : 'Delete role'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ─── Loan Lifecycle Tab ─── */

interface LifecycleStage {
  id: string
  stage: string
  label: string
  description: string
  isEnabled: boolean
  isRequired: boolean
  displayOrder: number
}

const STAGE_COLOURS: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  ACTIVE: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  CLOSED: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
}

function LoanLifecycleTab({ portfolioId }: { portfolioId: string }) {
  const queryClient = useQueryClient()
  const { can } = usePermissions()
  const canEdit = can('settings', 'Edit')
  const [editingStage, setEditingStage] = useState<string | null>(null)
  const [editDesc, setEditDesc] = useState('')
  const [originalDesc, setOriginalDesc] = useState('')

  const stagesQuery = useQuery({
    queryKey: ['lifecycle-stages', portfolioId],
    queryFn: () => apiClient.get<ApiResponse<LifecycleStage[]>>(`/portfolios/${portfolioId}/lifecycle-stages`).then((r) => r.data.data),
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['lifecycle-stages', portfolioId] })

  const toggleMutation = useMutation({
    mutationFn: ({ stage, isEnabled }: { stage: string; isEnabled: boolean }) =>
      apiClient.patch(`/portfolios/${portfolioId}/lifecycle-stages/${stage}`, { isEnabled }),
    onSuccess: () => { invalidate() },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update stage')),
  })

  const descMutation = useMutation({
    mutationFn: ({ stage, description }: { stage: string; description: string }) =>
      apiClient.patch(`/portfolios/${portfolioId}/lifecycle-stages/${stage}`, { description }),
    onSuccess: () => { invalidate(); setEditingStage(null); toast.success('Description updated') },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update')),
  })

  const cancelEditDesc = () => {
    if (editDesc !== originalDesc && !window.confirm('Discard description changes?')) return
    setEditingStage(null)
  }

  if (stagesQuery.isLoading) return <p className="text-sm text-muted-foreground">Loading...</p>
  if (stagesQuery.isError) return <p className="text-sm text-red-600">Failed to load lifecycle stages.</p>

  const stages = stagesQuery.data ?? []
  const enabledCount = stages.filter((s) => s.isEnabled).length

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-sm font-semibold text-foreground">Loan Lifecycle</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Choose which loan stages are used in this portfolio. Disabled stages won't appear in dropdowns, filters, or status transitions. Required stages cannot be turned off.
        </p>
        <p className="mt-1 text-xs text-muted-foreground/70">{enabledCount} of {stages.length} stages enabled</p>
      </div>

      {/* Visual lifecycle flow */}
      <div className="flex flex-wrap items-center gap-1.5">
        {stages.filter((s) => s.isEnabled).map((stage, i, arr) => (
          <div key={stage.stage} className="flex items-center gap-1.5">
            <span className={cn('rounded-md px-2 py-1 text-[11px] font-medium', STAGE_COLOURS[stage.stage] ?? 'bg-muted text-muted-foreground')}>
              {stage.label}
            </span>
            {i < arr.length - 1 && <span className="text-muted-foreground/40">&rarr;</span>}
          </div>
        ))}
      </div>

      {/* Stage list */}
      <div className="space-y-2">
        {stages.map((stage) => {
          const isEditing = editingStage === stage.stage
          const colour = STAGE_COLOURS[stage.stage] ?? 'bg-muted text-muted-foreground'

          return (
            <div key={stage.stage} className={cn('rounded-lg border bg-card px-4 py-3 transition-opacity', !stage.isEnabled && 'opacity-50')}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={cn('rounded-md px-2 py-0.5 text-[11px] font-medium', colour)}>{stage.label}</span>
                    {stage.isRequired && (
                      <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground">
                        <Lock className="h-3 w-3" /> Required
                      </span>
                    )}
                  </div>
                  {!isEditing ? (
                    <div className="mt-1 flex items-center gap-1.5">
                      <p className="text-xs text-muted-foreground">{stage.description}</p>
                      {canEdit && (
                        <button
                          onClick={() => { setEditingStage(stage.stage); setEditDesc(stage.description); setOriginalDesc(stage.description) }}
                          className="shrink-0 rounded p-0.5 text-muted-foreground/50 hover:text-muted-foreground"
                          aria-label={`Edit description for ${stage.label}`}
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="mt-2 flex gap-2">
                      <label htmlFor={`stage-desc-${stage.stage}`} className="sr-only">Description for {stage.label}</label>
                      <input
                        id={`stage-desc-${stage.stage}`}
                        type="text"
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                        className="flex-1 rounded-md border border-border bg-background px-2 py-1 text-xs focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                        onKeyDown={(e) => { if (e.key === 'Enter') descMutation.mutate({ stage: stage.stage, description: editDesc }) }}
                      />
                      <button
                        onClick={() => descMutation.mutate({ stage: stage.stage, description: editDesc })}
                        disabled={descMutation.isPending}
                        className="rounded-md bg-primary px-2 py-1 text-[11px] font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                      >
                        Save
                      </button>
                      <button onClick={cancelEditDesc} className="rounded-md border border-input px-2 py-1 text-[11px] font-medium hover:bg-accent">Cancel</button>
                    </div>
                  )}
                </div>
                <div className="shrink-0">
                  {stage.isRequired ? (
                    <span className="inline-flex h-6 w-11 items-center rounded-full bg-primary cursor-not-allowed opacity-70" aria-label="Required stage — always enabled">
                      <span className="inline-block h-5 w-5 translate-x-5 rounded-full bg-white shadow-sm" />
                    </span>
                  ) : (
                    <button
                      onClick={() => toggleMutation.mutate({ stage: stage.stage, isEnabled: !stage.isEnabled })}
                      disabled={!canEdit}
                      className={cn(
                        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                        stage.isEnabled ? 'bg-primary' : 'bg-muted'
                      )}
                      role="switch"
                      aria-checked={stage.isEnabled}
                      aria-label={`${stage.isEnabled ? 'Disable' : 'Enable'} ${stage.label} stage`}
                    >
                      <span className={cn('pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform', stage.isEnabled ? 'translate-x-5' : 'translate-x-0')} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}


/* ─── Document Templates Tab ─── */

interface DocumentTemplate {
  id: string | null
  documentType: string
  handlingMode: string
  templateFileName: string | null
  templateUploadedAt: string | null
  mergeFields: { field: string; description: string }[]
}

const DOC_TYPE_META: Record<string, { label: string; desc: string }> = {
  LOAN_AGREEMENT: {
    label: 'Loan Agreement',
    desc: 'Controls whether a signed agreement is required before a loan can be activated.',
  },
  // Removed: REPAYMENT_RECEIPT, LENDER_STATEMENT, LENDER_ONBOARDING_FORM. Their backend
  // entries were configured-only — no service ever generated them. When that capability
  // lands, restore the entries here in lockstep with the matching DocumentTemplateService
  // generators.
}

const HANDLING_MODES = [
  { value: 'PLATFORM', label: 'Platform', desc: 'Upload a template. The platform prepares a draft; signed upload is still required before activation.' },
  { value: 'EXTERNAL', label: 'External', desc: 'Prepare agreements outside the platform. Signed upload is required before activation.' },
  { value: 'DISABLED', label: 'Disabled', desc: 'No agreement is required for activation.' },
] as const

function DocumentTemplatesTab({ portfolioId }: { portfolioId: string }) {
  const queryClient = useQueryClient()
  const [expandedType, setExpandedType] = useState<string | null>(null)

  const templatesQuery = useQuery({
    queryKey: ['document-templates', portfolioId],
    queryFn: () => apiClient.get<ApiResponse<DocumentTemplate[]>>(`/portfolios/${portfolioId}/document-templates`).then((r) => r.data.data),
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['document-templates', portfolioId] })

  const modeMutation = useMutation({
    mutationFn: ({ docType, mode }: { docType: string; mode: string }) =>
      apiClient.patch(`/portfolios/${portfolioId}/document-templates/${docType}/mode`, { handlingMode: mode }),
    onSuccess: () => { invalidate(); toast.success('Mode updated') },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to update mode'),
  })

  const uploadMutation = useMutation({
    mutationFn: ({ docType, file }: { docType: string; file: File }) => {
      const formData = new FormData()
      formData.append('file', file)
      return apiClient.post(`/portfolios/${portfolioId}/document-templates/${docType}/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    },
    onSuccess: () => { invalidate(); toast.success('Template uploaded') },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to upload template'),
  })

  if (templatesQuery.isLoading) return <p className="text-sm text-muted-foreground">Loading...</p>
  if (templatesQuery.isError) return <p className="text-sm text-red-600">Failed to load document templates.</p>

  const templates = templatesQuery.data ?? []

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-sm font-semibold text-foreground">Document Templates</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Configure how each document type is handled in this portfolio. Upload templates with merge fields for automatic generation, or mark as external if documents are prepared outside the platform.
        </p>
      </div>

      <div className="space-y-3">
        {templates.map((template) => {
          const meta = DOC_TYPE_META[template.documentType]
          if (!meta) return null
          const isExpanded = expandedType === template.documentType
          const isPlatform = template.handlingMode === 'PLATFORM'
          const isExternal = template.handlingMode === 'EXTERNAL'
          const isDisabled = template.handlingMode === 'DISABLED'

          return (
            <div key={template.documentType} className={cn('rounded-lg border bg-card transition-opacity', isDisabled && 'opacity-50')}>
              {/* Header */}
              <div className="flex items-start justify-between gap-3 px-4 py-4">
                <button onClick={() => setExpandedType(isExpanded ? null : template.documentType)} className="min-w-0 flex-1 text-left">
                  <p className="text-sm font-medium text-foreground">{meta.label}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{meta.desc}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className={cn(
                      'rounded px-2 py-0.5 text-[10px] font-medium',
                      isPlatform && 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
                      isExternal && 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
                      isDisabled && 'bg-muted text-muted-foreground',
                    )}>
                      {isPlatform ? 'Platform' : isExternal ? 'External' : 'Disabled'}
                    </span>
                    {isPlatform && template.templateFileName && (
                      <span className="text-[10px] text-muted-foreground">{template.templateFileName}</span>
                    )}
                  </div>
                </button>
              </div>

              {/* Expanded content */}
              {isExpanded && (
                <div className="border-t border-border px-4 py-4 space-y-4">
                  {/* Mode selector */}
                  <div>
                    <label className="mb-2 block text-xs font-medium text-muted-foreground">Handling mode</label>
                    <div className="space-y-2">
                      {HANDLING_MODES.map((mode) => (
                        <label key={mode.value} className="flex items-start gap-3 cursor-pointer">
                          <input
                            type="radio"
                            name={`mode-${template.documentType}`}
                            checked={template.handlingMode === mode.value}
                            onChange={() => modeMutation.mutate({ docType: template.documentType, mode: mode.value })}
                            className="mt-0.5 h-4 w-4 border-input"
                          />
                          <div>
                            <span className="text-sm font-medium">{mode.label}</span>
                            <p className="text-xs text-muted-foreground">{mode.desc}</p>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Template upload — only for Platform mode */}
                  {isPlatform && (
                    <div>
                      <label className="mb-2 block text-xs font-medium text-muted-foreground">Template file</label>
                      {template.templateFileName ? (
                        <div className="flex items-center gap-3 rounded-md border border-border bg-muted/50 px-3 py-2">
                          <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium truncate">{template.templateFileName}</p>
                            {template.templateUploadedAt && (
                              <p className="text-[10px] text-muted-foreground">Uploaded {new Date(template.templateUploadedAt).toLocaleDateString()}</p>
                            )}
                          </div>
                          <label className="shrink-0 cursor-pointer rounded-md bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary hover:bg-primary/20">
                            Replace
                            <input
                              type="file"
                              accept=".docx,.pdf"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0]
                                if (file) uploadMutation.mutate({ docType: template.documentType, file })
                              }}
                            />
                          </label>
                        </div>
                      ) : (
                        <label className="flex h-20 cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-border text-sm text-muted-foreground hover:border-primary transition-colors">
                          {uploadMutation.isPending ? 'Uploading...' : 'Click to upload template (.docx, .pdf)'}
                          <input
                            type="file"
                            accept=".docx,.pdf"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0]
                              if (file) uploadMutation.mutate({ docType: template.documentType, file })
                            }}
                          />
                        </label>
                      )}
                    </div>
                  )}

                  {/* External mode note */}
                  {isExternal && (
                    <div className="rounded-md bg-blue-50 dark:bg-blue-900/10 border border-blue-200 dark:border-blue-800 px-3 py-2">
                      <p className="text-xs text-blue-700 dark:text-blue-400">
                        Documents for this type are prepared externally. You can upload signed copies directly to each loan or lender record.
                      </p>
                    </div>
                  )}

                  {/* Merge fields reference — for Platform mode */}
                  {isPlatform && template.mergeFields.length > 0 && (
                    <div>
                      <label className="mb-2 block text-xs font-medium text-muted-foreground">Available merge fields</label>
                      <p className="mb-2 text-xs text-muted-foreground">Use these placeholders in your template. They'll be replaced with real data when the document is generated.</p>
                      <div className="rounded-md border border-border bg-muted/30 divide-y divide-border text-xs">
                        {template.mergeFields.map((mf) => (
                          <div key={mf.field} className="flex items-center justify-between px-3 py-1.5">
                            <code className="font-mono text-primary">{mf.field}</code>
                            <span className="text-muted-foreground ml-3">{mf.description}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ─── Notification Channels Tab ─── */

function BudgetAllocationCard({ portfolioId, incomeRatio, expenseRatio, benchmarkRate: benchmarkRateProp }: { portfolioId: string; incomeRatio: string; expenseRatio: string; benchmarkRate?: string }) {
  const { can } = usePermissions()
  const canEdit = can('settings', 'Edit')
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [income, setIncome] = useState('')
  const [expense, setExpense] = useState('')
  const [benchmark, setBenchmark] = useState('')
  const fetchPortfolios = usePortfolioStore((s) => s.fetch)

  const incPct = (parseFloat(incomeRatio ?? '1') * 100).toFixed(0)
  const expPct = (parseFloat(expenseRatio ?? '0') * 100).toFixed(0)
  const benchPct = benchmarkRateProp ? parseFloat(benchmarkRateProp).toFixed(1) : null

  const dirty = editing && (income !== incPct || expense !== expPct || benchmark !== (benchPct ?? ''))

  const handleEdit = () => {
    setIncome(incPct)
    setExpense(expPct)
    setBenchmark(benchPct ?? '')
    setEditing(true)
  }

  const handleCancel = () => {
    if (dirty && !window.confirm('Discard unsaved changes?')) return
    setEditing(false)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await apiClient.put(`/portfolios/${portfolioId}`, {
        incomeAllocationRatio: parseFloat(income) / 100,
        expenseAllocationRatio: parseFloat(expense) / 100,
        benchmarkRate: benchmark ? parseFloat(benchmark) : null,
      })
      await fetchPortfolios({ force: true })
      toast.success('Budget allocation updated')
      setEditing(false)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update allocation'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      {!editing && canEdit && (
        <div className="flex justify-end mb-3">
          <button onClick={handleEdit} className="text-xs text-primary hover:underline flex items-center gap-1" aria-label="Edit budget allocation">
            <Pencil className="h-3 w-3" />
            Edit
          </button>
        </div>
      )}
      {!editing ? (
        <div className="grid grid-cols-3 gap-6 mt-4">
          <div>
            <p className="text-2xl font-bold">{incPct}%</p>
            <p className="text-xs text-muted-foreground">of total income</p>
            <div className="mt-1.5 h-1.5 w-full rounded-full bg-muted overflow-hidden">
              <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${incPct}%` }} />
            </div>
          </div>
          <div>
            <p className="text-2xl font-bold">{expPct}%</p>
            <p className="text-xs text-muted-foreground">of total expenses</p>
            <div className="mt-1.5 h-1.5 w-full rounded-full bg-muted overflow-hidden">
              <div className="h-full rounded-full bg-rose-500 transition-all" style={{ width: `${expPct}%` }} />
            </div>
          </div>
          <div>
            <p className="text-2xl font-bold">{benchPct ? `${benchPct}%` : '—'}</p>
            <p className="text-xs text-muted-foreground">benchmark rate PA</p>
            {benchPct && <p className="text-[10px] text-muted-foreground mt-1">Loans above this are expensive</p>}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">What % of your total income and expenses does this portfolio account for?</p>
          <div className="flex gap-4">
            <div className="space-y-1">
              <label htmlFor="budget-income" className="text-xs font-medium text-muted-foreground">Income %</label>
              <div className="relative w-28">
                <input id="budget-income" type="number" min="0" max="100" value={income} onChange={(e) => setIncome(e.target.value)} className={cn('w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm pr-8')} />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
              </div>
            </div>
            <div className="space-y-1">
              <label htmlFor="budget-expense" className="text-xs font-medium text-muted-foreground">Expenses %</label>
              <div className="relative w-28">
                <input id="budget-expense" type="number" min="0" max="100" value={expense} onChange={(e) => setExpense(e.target.value)} className={cn('w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm pr-8')} />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
              </div>
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="budget-benchmark" className="text-xs font-medium text-muted-foreground">Benchmark Rate (% PA)</label>
            <div className="relative w-32">
              <input id="budget-benchmark" type="number" step="0.1" min="0" value={benchmark} onChange={(e) => setBenchmark(e.target.value)} placeholder="e.g. 10" className={cn('w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm pr-10')} />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">% PA</span>
            </div>
            <p className="text-[11px] text-muted-foreground">Loans above this rate are considered expensive</p>
          </div>
          <div className="flex gap-2">
            <button onClick={handleSave} disabled={saving} className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
              {saving ? 'Saving...' : 'Save'}
            </button>
            <button onClick={handleCancel} className="rounded-md border border-input px-3 py-1.5 text-xs font-medium hover:bg-accent">Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}

function BrandingTabWrapper() {
  const portfolio = useActivePortfolio()
  if (!portfolio) return <p className="text-sm text-muted-foreground">No portfolio selected.</p>
  // Adapt the typed Portfolio entity into the BrandingData shape BrandingTab expects.
  // Portfolios do not have a tagline today (only the tenant does); pass an empty string so the
  // shared BrandingTab can render. Drift here would silently break the field — call out so the
  // BrandingData interface stays the contract, not `as any`.
  const brandingInput = {
    name: portfolio.name,
    tagline: '',
    brandColor: portfolio.brandColor ?? '#18181b',
    logoUrl: portfolio.logoUrl ?? '',
  }
  return <BrandingTab tenant={brandingInput} portfolioId={portfolio.id} />
}


/* ─── Member Row ─── */

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 30) return `${days}d ago`
  const months = Math.floor(days / 30)
  return `${months}mo ago`
}

interface MemberRowProps {
  member: Member
  /** Live list of role names this portfolio supports — used by the Change Role submenu. */
  availableRoles: string[]
  /** When false, the row is read-only — the actions menu trigger is hidden entirely. */
  canManage: boolean
  onSuspend: () => void
  onRemove: () => void
  onResendInvite: () => void
  onReassignRole: (role: string) => void
}

function MemberRow({ member, availableRoles, canManage, onSuspend, onRemove, onResendInvite, onReassignRole }: MemberRowProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [roleMenuOpen, setRoleMenuOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  // Coordinates for the portal-mounted menu, computed from the trigger button when opened.
  // Using a portal + viewport coordinates is the only reliable way to escape the outer
  // PortfolioSettings card's overflow-hidden, which otherwise clips this dropdown.
  const [menuPos, setMenuPos] = useState<{ top: number; right: number } | null>(null)
  const displayName = `${member.firstName} ${member.lastName}`.trim() || member.email
  const isPending = member.status === 'Pending'
  const isSuspended = member.status === 'Suspended'
  const joinLabel = isPending ? `Invited ${timeAgo(member.joinedAt)}` : `Joined ${timeAgo(member.joinedAt)}`

  const openMenu = () => {
    const rect = triggerRef.current?.getBoundingClientRect()
    if (rect) {
      // Conservative menu-height estimate covering the worst case (Change role + Resend invite +
      // Suspend + divider + Remove ≈ 5 items at ~32px each + padding). When dropping below would
      // clip the bottom edge, flip the menu above the trigger. Clamps top so it never goes
      // negative on tiny viewports — falls back to "best effort" rather than perfectly placed.
      const estimatedHeight = 200
      const wouldOverflowBelow = rect.bottom + estimatedHeight > window.innerHeight
      const top = wouldOverflowBelow
        ? Math.max(8, rect.top - estimatedHeight - 4)
        : rect.bottom + 4
      setMenuPos({ top, right: window.innerWidth - rect.right })
    }
    setMenuOpen(true)
  }
  const closeMenu = () => { setMenuOpen(false); setRoleMenuOpen(false) }

  return (
    <div className="flex items-center justify-between px-4 py-3">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
          {(member.firstName?.[0] || member.email[0]).toUpperCase()}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium text-foreground truncate">{displayName}</p>
            {member.isOwner && <span className="shrink-0 text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">Owner</span>}
            {isPending && <span className="shrink-0 text-[10px] bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 px-2 py-0.5 rounded-full font-medium">Pending</span>}
            {isSuspended && <span className="shrink-0 text-[10px] bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 px-2 py-0.5 rounded-full font-medium">Suspended</span>}
          </div>
          <p className="text-xs text-muted-foreground truncate">{member.email}</p>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-[11px] text-muted-foreground">{joinLabel}</span>
            {member.invitedByName && (
              <span className="text-[11px] text-muted-foreground/70">
                &middot; Invited by {member.invitedByName}
              </span>
            )}
            {member.isOwner && (
              <span className="text-[11px] text-muted-foreground/70">&middot; Portfolio creator</span>
            )}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {/* Owner already shows the prominent "Owner" badge near their name; the role pill here
            would just say "Admin" redundantly (or worse, a stale role name from before the
            tenant-Owner-only refactor). Skip it for Owner rows. */}
        {!member.isOwner && (
          <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{member.role}</span>
        )}
        {!member.isOwner && canManage && (
          <div className="relative">
            <button
              ref={triggerRef}
              onClick={() => menuOpen ? closeMenu() : openMenu()}
              className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label={`Actions for ${displayName}`}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
            >
              <MoreVertical className="h-4 w-4" aria-hidden="true" />
            </button>
            {menuOpen && menuPos && createPortal(
              <>
                <div className="fixed inset-0 z-[60]" onClick={closeMenu} />
                <div
                  className="fixed z-[70] w-48 rounded-md border border-border bg-popover py-1 shadow-md"
                  style={{ top: menuPos.top, right: menuPos.right }}
                >
                  {/* Reassign role */}
                  <div className="relative">
                    <button
                      onClick={() => setRoleMenuOpen(!roleMenuOpen)}
                      className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      <span className="flex items-center gap-2">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Change role
                      </span>
                      <span className="text-[10px]">&rsaquo;</span>
                    </button>
                    {roleMenuOpen && (
                      <div className="absolute right-full top-0 mr-1 w-40 rounded-md border border-border bg-popover py-1 shadow-md">
                        {availableRoles.length === 0 ? (
                          <div className="px-3 py-1.5 text-xs text-muted-foreground">No roles configured</div>
                        ) : availableRoles.map((role) => (
                          <button
                            key={role}
                            onClick={() => { closeMenu(); if (role !== member.role) onReassignRole(role) }}
                            className={cn(
                              'flex w-full items-center px-3 py-1.5 text-xs hover:bg-accent',
                              role === member.role ? 'text-primary font-medium' : 'text-muted-foreground hover:text-foreground'
                            )}
                          >
                            {role}
                            {role === member.role && <span className="ml-auto text-[10px]">current</span>}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Resend invite — only for pending */}
                  {isPending && (
                    <button
                      onClick={() => { closeMenu(); onResendInvite() }}
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Resend invite
                    </button>
                  )}

                  <button
                    onClick={() => { closeMenu(); onSuspend() }}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
                  >
                    <UserMinus className="h-3.5 w-3.5" />
                    Suspend
                  </button>

                  <div className="my-1 border-t border-border" />

                  <button
                    onClick={() => { closeMenu(); onRemove() }}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-red-600 hover:bg-accent"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              </>,
              document.body
            )}
          </div>
        )}
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════
   Export Configuration Tab
   ═══════════════════════════════════════════════════════ */

// Report-type display labels. Keep in sync with `ReportService.REPORT_FIELDS` keys —
// drift here means an admin sees the raw enum value instead of the friendly label.
const REPORT_LABELS: Record<string, string> = {
  LOAN_BOOK: 'Loan Book',
  LENDER_STATEMENT: 'Lender Statement',
  PAYMENT_HISTORY: 'Payment History',
  REPAYMENT_SCHEDULE: 'Repayment Schedule',
  REPAYMENT_SUMMARY: 'Repayment Summary',
  AFFORDABILITY: 'Affordability',
  // Legacy alias — older deployments stored INVESTOR_STATEMENT before the rename to
  // LENDER_STATEMENT. Map both so existing rows render correctly while we migrate.
  INVESTOR_STATEMENT: 'Lender Statement',
}

interface ExportConfigEntry {
  reportType: string
  allFields: string[]
  disabledFields: string[]
}

function ExportConfigTab({ portfolioId }: { portfolioId: string }) {
  const { can } = usePermissions()
  // Owner-only governance — toggling export-field visibility is policy, not member work.
  // Backend `payments:export` and `reports:Export *` permissions don't exist on member
  // roles, so let the same gate stop unauthorised members from even rendering the UI.
  const canManage = can('settings', 'update')

  const [expandedReport, setExpandedReport] = useState<string | null>(null)

  const { data: configsData, isLoading, isError, refetch } = useQuery({
    queryKey: ['export-configs', portfolioId],
    queryFn: () => apiClient.get<ApiResponse<ExportConfigEntry[]>>('/reports/export-config').then((r) => r.data.data),
    enabled: !!portfolioId && canManage,
  })

  const updateConfig = useMutation({
    mutationFn: ({ reportType, disabledFields }: { reportType: string; disabledFields: string[] }) =>
      apiClient.patch(`/reports/export-config/${reportType}`, { disabledFields }),
    onSuccess: () => {
      refetch()
      toast.success('Export configuration updated')
    },
    onError: () => toast.error('Failed to update export config'),
  })

  const configs = configsData ?? []

  if (!canManage) {
    return (
      <div className="rounded-lg border border-dashed p-6 text-center">
        <p className="text-sm font-medium">You don't have access to export configuration</p>
        <p className="mt-1 text-xs text-muted-foreground">Ask the portfolio owner to grant the Settings permission.</p>
      </div>
    )
  }
  if (isError) return <p className="text-sm text-amber-700 dark:text-amber-400">Couldn't load export configuration. Please refresh and try again.</p>
  if (isLoading) return <p className="text-sm text-muted-foreground">Loading export configuration...</p>

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-base font-semibold">Export Configuration</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Control which fields are available for export in each report. Disabled fields won't appear in the export field selector for portfolio members.
        </p>
      </div>

      <div className="space-y-2">
        {configs.map((config) => {
          const label = REPORT_LABELS[config.reportType] ?? config.reportType
          const isExpanded = expandedReport === config.reportType
          const disabledCount = (config.disabledFields ?? []).length
          const totalCount = (config.allFields ?? []).length

          return (
            <div key={config.reportType} className="rounded-lg border bg-card">
              <button
                onClick={() => setExpandedReport(isExpanded ? null : config.reportType)}
                className="flex w-full items-center justify-between px-4 py-3 text-left"
              >
                <div className="flex items-center gap-2">
                  <ChevronRight className={cn('h-3.5 w-3.5 text-muted-foreground transition-transform', isExpanded && 'rotate-90')} />
                  <span className="text-sm font-medium">{label}</span>
                  <span className="text-[10px] text-muted-foreground">
                    {disabledCount > 0 ? `${totalCount - disabledCount}/${totalCount} fields enabled` : `${totalCount} fields`}
                  </span>
                </div>
                {disabledCount > 0 && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                    {disabledCount} hidden
                  </span>
                )}
              </button>

              {isExpanded && (
                <div className="border-t px-4 py-3">
                  <p className="mb-2 text-[10px] text-muted-foreground">Toggle fields on/off. Disabled fields won't be available in exports.</p>
                  <div className="space-y-1">
                    {(config.allFields ?? []).map((field) => {
                      const isDisabled = (config.disabledFields ?? []).includes(field)
                      return (
                        <div key={field} className="flex items-center justify-between rounded-md px-3 py-1.5 text-xs hover:bg-accent/50">
                          <span className={isDisabled ? 'text-muted-foreground line-through' : 'font-medium'}>{field}</span>
                          <button
                            onClick={() => {
                              const currentDisabled = config.disabledFields ?? []
                              const newDisabled = isDisabled
                                ? currentDisabled.filter((f) => f !== field)
                                : [...currentDisabled, field]
                              updateConfig.mutate({ reportType: config.reportType, disabledFields: newDisabled })
                            }}
                            className={cn(
                              'relative h-5 w-9 rounded-full transition-colors',
                              isDisabled ? 'bg-muted-foreground/30' : 'bg-primary'
                            )}
                          >
                            <span className={cn(
                              'absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform',
                              isDisabled ? 'left-0.5' : 'left-[18px]'
                            )} />
                          </button>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
