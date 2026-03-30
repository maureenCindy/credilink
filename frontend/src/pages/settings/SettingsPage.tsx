import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { useSearchParams } from 'react-router-dom'
import { useTenantInfo } from '@/hooks/useTenant'
import { cn } from '@/lib/utils'
import { StatusPill } from './settings-components'
import { BillingTab } from './tabs/BillingTab'
import { PlanUsageTab } from './tabs/PlanUsageTab'
import CommsConfigTab from './CommsConfigTab'
import { useAuthStore } from '@/stores/auth.store'
import { useUiStore } from '@/stores/ui.store'
import { usersApi } from '@/api/users.api'
import { ROLE_LABELS } from '@/lib/constants'
import { Pencil, X, Sun, Moon, Monitor, ChevronRight, Shield } from 'lucide-react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import apiClient from '@/api/client'
import type { ApiResponse } from '@/types/api.types'
import { useActivePortfolio } from '@/stores/portfolio.store'

const ALL_TABS = ['Profile', 'Roles', 'Email & SMS', 'Billing', 'Plan Usage'] as const
type Tab = (typeof ALL_TABS)[number]

export default function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab') as Tab | null
  const [activeTab, setActiveTab] = useState<Tab>(
    tabParam && ALL_TABS.includes(tabParam as Tab) ? tabParam as Tab : 'Profile'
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
          Manage your account, workspace, and billing.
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
            {tab === 'Profile' && tenant && <StatusPill status={tenant.status} />}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === 'Profile' && <ProfileSubTab />}
      {activeTab === 'Roles' && <AccountRolesTab />}
      {activeTab === 'Email & SMS' && <CommsConfigTab />}
      {activeTab === 'Billing' && <BillingTab />}
      {activeTab === 'Plan Usage' && <PlanUsageTab />}
    </div>
  )
}

/* ─── Profile Tab ─── */

function ProfileSubTab() {
  const user = useAuthStore((s) => s.user)
  const theme = useUiStore((s) => s.theme)
  const setTheme = useUiStore((s) => s.setTheme)

  const [editing, setEditing] = useState(false)
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [saving, setSaving] = useState(false)

  if (!user) return null

  const handleSaveProfile = async () => {
    setSaving(true)
    try {
      const response = await usersApi.updateProfile({ phone: phone || undefined })
      const updated = response.data.data
      useAuthStore.getState().setAuth(
        useAuthStore.getState().accessToken!,
        { ...user, phone: updated.phone },
        useAuthStore.getState().tenant!
      )
      toast.success('Profile updated')
      setEditing(false)
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update profile')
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
      {/* Profile info */}
      <Section
        title="Profile"
        action={
          !editing ? (
            <button onClick={() => { setPhone(user.phone ?? ''); setEditing(true) }} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Edit profile">
              <Pencil className="h-4 w-4" />
            </button>
          ) : (
            <button onClick={handleCancelEdit} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Cancel">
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
              <label htmlFor="edit-phone" className="mb-1 block text-sm text-muted-foreground">Phone</label>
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
              <button onClick={handleSaveProfile} disabled={saving} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                {saving ? 'Saving...' : 'Save changes'}
              </button>
              <button onClick={handleCancelEdit} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">Cancel</button>
            </div>
          </div>
        )}
      </Section>

      {/* Appearance */}
      <Section title="Appearance">
        <p className="mb-4 text-sm text-muted-foreground">Choose how RepayIntel looks to you.</p>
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

      {/* Privacy */}
      <Section title="Privacy">
        <p className="mb-4 text-sm text-muted-foreground">Learn how your information is protected.</p>
        <div className="space-y-3">
          <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" className="flex items-center justify-between rounded-lg border p-4 text-sm font-medium transition-colors hover:bg-accent">
            Privacy Policy
            <svg className="h-4 w-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
          </a>
          <a href="/terms" target="_blank" rel="noopener noreferrer" className="flex items-center justify-between rounded-lg border p-4 text-sm font-medium transition-colors hover:bg-accent">
            Terms of Service
            <svg className="h-4 w-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
          </a>
        </div>
      </Section>
    </div>
  )
}

/* ─── Two-Factor Authentication ─── */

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
      useAuthStore.getState().setAuth(useAuthStore.getState().accessToken!, { ...user, is2faEnabled: true }, useAuthStore.getState().tenant!)
      setStep('idle'); setCode(''); setSecret(''); setQrCodeUri('')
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
      useAuthStore.getState().setAuth(useAuthStore.getState().accessToken!, { ...user, is2faEnabled: false }, useAuthStore.getState().tenant!)
      setStep('idle'); setCode('')
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Invalid verification code')
    } finally {
      setIsLoading(false)
    }
  }

  const handleCancel = () => { setStep('idle'); setCode(''); setError(''); setSecret(''); setQrCodeUri('') }

  return (
    <Section title="Two-Factor Authentication">
      {step === 'idle' && (
        <>
          <p className="mb-4 text-sm text-muted-foreground">
            {user.is2faEnabled ? 'Two-factor authentication is enabled on your account.' : 'Add an extra layer of security by enabling two-factor authentication.'}
          </p>
          <div className="flex items-center gap-3">
            <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium', user.is2faEnabled ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200')}>
              {user.is2faEnabled ? 'Enabled' : 'Disabled'}
            </span>
            {user.is2faEnabled ? (
              <button onClick={() => { setStep('disable'); setCode(''); setError('') }} className="rounded-md border border-destructive/50 px-4 py-2 text-sm font-medium text-destructive hover:bg-destructive/5">Disable 2FA</button>
            ) : (
              <button onClick={handleSetup} disabled={isLoading} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">{isLoading ? 'Setting up...' : 'Enable 2FA'}</button>
            )}
          </div>
        </>
      )}

      {step === 'setup' && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">Scan the QR code with your authenticator app, then enter the 6-digit code.</p>
          <div className="flex justify-center">
            <div className="rounded-lg border bg-white p-4">
              <img src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(qrCodeUri)}`} alt="2FA QR Code" className="h-[200px] w-[200px]" />
            </div>
          </div>
          <div className="rounded-lg border bg-muted/50 p-3">
            <p className="mb-1 text-xs font-medium text-muted-foreground">Can't scan? Enter this key manually:</p>
            <p className="select-all break-all font-mono text-sm font-medium">{secret}</p>
          </div>
          <div className="space-y-2">
            <label htmlFor="verify-code" className="text-sm font-medium">Verification Code</label>
            <input id="verify-code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className="flex h-10 w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-center text-lg tracking-widest ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" placeholder="000000" />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex gap-3">
            <button onClick={handleVerify} disabled={isLoading || code.length !== 6} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">{isLoading ? 'Verifying...' : 'Verify and enable'}</button>
            <button onClick={handleCancel} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">Cancel</button>
          </div>
        </div>
      )}

      {step === 'disable' && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">Enter the 6-digit code from your authenticator app to disable 2FA.</p>
          <div className="space-y-2">
            <label htmlFor="disable-code" className="text-sm font-medium">Authentication Code</label>
            <input id="disable-code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className="flex h-10 w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-center text-lg tracking-widest ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" placeholder="000000" />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex gap-3">
            <button onClick={handleDisable} disabled={isLoading || code.length !== 6} className="rounded-md bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50">{isLoading ? 'Disabling...' : 'Disable 2FA'}</button>
            <button onClick={handleCancel} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">Cancel</button>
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

function FieldDisplay({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-medium">{value}</p>
    </div>
  )
}

/* ─── Account Roles Tab ─── */

interface IamRole {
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
  fields: { key: string; label: string; description: string; defaultTier: string }[]
}

const ROLE_DESCRIPTIONS: Record<string, string> = {
  'portfolio-admin': 'Full control over all portfolio resources, settings, and members.',
  'portfolio-finance': 'View/edit loans, record payments, view reports, export data.',
  'portfolio-loan-officer': 'Create and manage loans, onboard lenders, manage tasks.',
  'portfolio-auditor': 'Read-only access to all data, reports, analytics, and audit trail.',
  'portfolio-viewer': 'Read-only access to loan list and lender list.',
}

const ROLE_DISPLAY_NAMES: Record<string, string> = {
  'portfolio-admin': 'Admin',
  'portfolio-finance': 'Finance',
  'portfolio-loan-officer': 'Loan Officer',
  'portfolio-auditor': 'Auditor',
  'portfolio-viewer': 'Viewer',
}

function AccountRolesTab() {
  const portfolio = useActivePortfolio()
  const queryClient = useQueryClient()
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null)
  const [expandedResource, setExpandedResource] = useState<string | null>(null)
  const [initialized, setInitialized] = useState(false)

  const rolesQuery = useQuery({
    queryKey: ['account-iam-roles', portfolio?.id],
    queryFn: () => apiClient.get<ApiResponse<IamRole[]>>(`/portfolios/${portfolio!.id}/roles`).then((r) => r.data.data),
    enabled: !!portfolio?.id,
  })

  const schemaQuery = useQuery({
    queryKey: ['account-roles-schema', portfolio?.id],
    queryFn: () => apiClient.get<ApiResponse<ResourceSchema[]>>(`/portfolios/${portfolio!.id}/roles/schema`).then((r) => r.data.data),
    enabled: !!portfolio?.id,
  })

  const roles = (rolesQuery.data ?? []).filter((r) => r.name.startsWith('portfolio-'))
  const schema = schemaQuery.data ?? []

  useEffect(() => {
    if (roles.length > 0 && !initialized) {
      setSelectedRoleId(roles[0].id)
      setInitialized(true)
    }
  }, [roles, initialized])

  const selectedRole = roles.find((r) => r.id === selectedRoleId)

  if (!portfolio) {
    return <p className="text-sm text-muted-foreground">Select a portfolio to manage role defaults.</p>
  }

  if (rolesQuery.isLoading || schemaQuery.isLoading) {
    return <p className="text-sm text-muted-foreground">Loading roles...</p>
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold">Role Defaults</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Configure the default permissions for each role. These apply across all your portfolios. Changes take effect immediately.
        </p>
      </div>

      {/* Role selector */}
      <div className="flex flex-wrap gap-2">
        {roles.map((role) => (
          <button
            key={role.id}
            onClick={() => { setSelectedRoleId(role.id); setExpandedResource(null) }}
            className={cn(
              'rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
              selectedRoleId === role.id ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
            )}
          >
            {ROLE_DISPLAY_NAMES[role.name] ?? role.name}
          </button>
        ))}
      </div>

      {selectedRole && (
        <>
          {/* Role info */}
          <div className="rounded-lg border bg-card px-4 py-3">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-muted-foreground" />
              <p className="text-sm font-medium">{ROLE_DISPLAY_NAMES[selectedRole.name] ?? selectedRole.name}</p>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {ROLE_DESCRIPTIONS[selectedRole.name] ?? selectedRole.description ?? 'No description'}
            </p>
          </div>

          {/* Permission matrix */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Resources & Actions</p>
            {schema.map((resource) => {
              const perms = selectedRole.permissions[resource.key] as any
              const isEnabled = perms?.enabled ?? false
              const actions: string[] = perms?.actions ?? []
              const isExpanded = expandedResource === resource.key

              return (
                <div key={resource.key} className={cn('rounded-lg border bg-card transition-opacity', !isEnabled && 'opacity-40')}>
                  <button
                    onClick={() => setExpandedResource(isExpanded ? null : resource.key)}
                    className="flex w-full items-center justify-between px-4 py-3 text-left"
                  >
                    <div className="flex items-center gap-2">
                      <ChevronRight className={cn('h-3.5 w-3.5 text-muted-foreground transition-transform', isExpanded && 'rotate-90')} />
                      <p className="text-sm font-medium">{resource.label}</p>
                      <span className="text-[10px] text-muted-foreground">
                        {isEnabled ? `${actions.length}/${resource.actions.length} actions` : 'off'}
                      </span>
                    </div>
                    <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-medium', isEnabled ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-muted text-muted-foreground')}>
                      {isEnabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-border px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {resource.actions.map((action) => {
                          const active = actions.includes(action.key)
                          return (
                            <span
                              key={action.key}
                              title={action.description}
                              className={cn(
                                'rounded-md border px-2 py-1 text-xs font-medium',
                                active
                                  ? 'border-primary bg-primary/10 text-primary'
                                  : 'border-border text-muted-foreground/50'
                              )}
                            >
                              {action.label}
                            </span>
                          )
                        })}
                      </div>
                      {resource.fields.length > 0 && (
                        <div className="mt-3">
                          <p className="mb-2 text-[10px] font-medium text-muted-foreground uppercase">Field Visibility</p>
                          <div className="space-y-1">
                            {resource.fields.map((field) => {
                              const fv = (perms?.fieldVisibility ?? {})[field.key] ?? field.defaultTier
                              return (
                                <div key={field.key} className="flex items-center justify-between text-xs">
                                  <span>{field.label}</span>
                                  <span className={cn('rounded px-1.5 py-0.5 text-[10px] font-medium', fv === 'hidden' ? 'bg-red-100 text-red-700' : fv === 'full' ? 'bg-green-100 text-green-700' : 'bg-muted text-muted-foreground')}>
                                    {fv}
                                  </span>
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

          <div className="rounded-md border border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-900/10 px-4 py-3">
            <p className="text-xs text-blue-700 dark:text-blue-400">
              To edit role permissions, go to <a href="/portfolio-settings" className="font-medium underline">Portfolio Settings → Roles</a>. Changes apply to all portfolios that use account defaults.
            </p>
          </div>
        </>
      )}
    </div>
  )
}
