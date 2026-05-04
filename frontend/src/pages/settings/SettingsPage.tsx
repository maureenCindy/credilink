import { useState, useEffect } from 'react'
import axios from 'axios'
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
import {
  Pencil, X, Sun, Moon, Monitor, ChevronRight, LogOut, Loader2, Wallet,
} from 'lucide-react'
import { formatCurrency } from '@/lib/format'
import { CURRENCIES as CURRENCIES_FOR_PROFILE } from '@/lib/currency'

const ALL_TABS = ['Profile', 'Communication', 'Billing', 'Plan Usage'] as const
type Tab = (typeof ALL_TABS)[number]

export default function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab') as Tab | null
  const [activeTab, setActiveTab] = useState<Tab>(
    tabParam && ALL_TABS.includes(tabParam as Tab) ? tabParam as Tab : 'Profile'
  )
  const { data: tenant } = useTenantInfo()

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

      {activeTab === 'Profile' && <ProfileSubTab />}
      {activeTab === 'Communication' && <CommsConfigTab />}
      {activeTab === 'Billing' && <BillingTab />}
      {activeTab === 'Plan Usage' && <PlanUsageTab />}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════
   Profile Tab
   ═══════════════════════════════════════════════════════ */

function ProfileSubTab() {
  const user = useAuthStore((s) => s.user)
  const theme = useUiStore((s) => s.theme)
  const setTheme = useUiStore((s) => s.setTheme)
  const logout = useAuthStore((s) => s.logout)

  const [editing, setEditing] = useState(false)
  const [firstName, setFirstName] = useState(user?.firstName ?? '')
  const [lastName, setLastName] = useState(user?.lastName ?? '')
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [saving, setSaving] = useState(false)
  const [revokingAll, setRevokingAll] = useState(false)

  if (!user) return null

  const handleStartEdit = () => {
    setFirstName(user.firstName)
    setLastName(user.lastName)
    setPhone(user.phone ?? '')
    setEditing(true)
  }

  const handleSaveProfile = async () => {
    if (!firstName.trim() || !lastName.trim()) {
      toast.error('First name and last name are required')
      return
    }
    setSaving(true)
    try {
      const response = await usersApi.updateProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim() || undefined,
      })
      const updated = response.data.data
      useAuthStore.getState().setAuth(
        useAuthStore.getState().accessToken!,
        { ...user, firstName: updated.firstName, lastName: updated.lastName, phone: updated.phone },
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
    setFirstName(user.firstName)
    setLastName(user.lastName)
    setPhone(user.phone ?? '')
    setEditing(false)
  }

  const handleRevokeAllSessions = async () => {
    if (!confirm('This will log you out of all devices, including this one. Continue?')) return
    setRevokingAll(true)
    try {
      const token = useAuthStore.getState().accessToken
      await axios.delete(`${import.meta.env.VITE_API_URL || ''}/api/iam/v1/users/${user.id}/sessions`, {
        headers: { Authorization: `Bearer ${token}` },
        withCredentials: true,
      })
      toast.success('All sessions revoked. Logging out...')
      setTimeout(() => logout(), 1500)
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to revoke sessions')
      setRevokingAll(false)
    }
  }

  return (
    <div className="space-y-6">
      <Section
        title="Profile"
        action={
          !editing ? (
            <button onClick={handleStartEdit} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Edit profile">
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
            <FieldDisplay label="First Name" value={user.firstName} />
            <FieldDisplay label="Last Name" value={user.lastName} />
            <FieldDisplay label="Email" value={user.email} />
            <FieldDisplay label="Phone" value={user.phone ?? 'Not provided'} />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="edit-firstName" className="mb-1 block text-sm text-muted-foreground">First Name</label>
                <input id="edit-firstName" type="text" value={firstName} onChange={(e) => setFirstName(e.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
              </div>
              <div>
                <label htmlFor="edit-lastName" className="mb-1 block text-sm text-muted-foreground">Last Name</label>
                <input id="edit-lastName" type="text" value={lastName} onChange={(e) => setLastName(e.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
              </div>
              <div>
                <label className="mb-1 block text-sm text-muted-foreground">Email</label>
                <p className="flex h-10 items-center rounded-md border border-input bg-muted/50 px-3 text-sm text-muted-foreground">{user.email}</p>
              </div>
              <div>
                <label htmlFor="edit-phone" className="mb-1 block text-sm text-muted-foreground">Phone</label>
                <input id="edit-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 234 567 8900" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
              </div>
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

      <FinancialProfileSection />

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

      <TwoFactorSection />

      <Section title="Sessions">
        <p className="mb-4 text-sm text-muted-foreground">
          Manage your active login sessions across all devices. If you suspect unauthorized access, revoke all sessions to force re-authentication everywhere.
        </p>
        <button
          onClick={handleRevokeAllSessions}
          disabled={revokingAll}
          className="flex items-center gap-2 rounded-md border border-destructive/50 px-4 py-2 text-sm font-medium text-destructive hover:bg-destructive/5 disabled:opacity-50"
        >
          {revokingAll ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
          {revokingAll ? 'Revoking sessions...' : 'Log out all devices'}
        </button>
      </Section>

      <Section title="Privacy">
        <p className="mb-4 text-sm text-muted-foreground">Learn how your information is protected.</p>
        <div className="space-y-3">
          <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" className="flex items-center justify-between rounded-lg border p-4 text-sm font-medium transition-colors hover:bg-accent">
            Privacy Policy
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </a>
          <a href="/terms" target="_blank" rel="noopener noreferrer" className="flex items-center justify-between rounded-lg border p-4 text-sm font-medium transition-colors hover:bg-accent">
            Terms of Service
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </a>
        </div>
      </Section>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════
   Two-Factor Authentication
   ═══════════════════════════════════════════════════════ */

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
            <div className="rounded-lg border bg-white p-4 dark:bg-zinc-100">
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


/* ═══════════════════════════════════════════════════════
   Financial Profile
   ═══════════════════════════════════════════════════════ */

function FinancialProfileSection() {
  const user = useAuthStore((s) => s.user)
  const incomeCcy = user?.incomeCurrency ?? 'USD'
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [incomeCurrency, setIncomeCurrency] = useState('')
  const [income, setIncome] = useState('')
  const [expenses, setExpenses] = useState('')
  const [ratio, setRatio] = useState('')

  if (!user) return null

  const hasProfile = user.monthlyIncome != null
  const disposable = hasProfile ? (parseFloat(user.monthlyIncome!) - parseFloat(user.monthlyExpenses ?? '0')) : null
  const maxSafe = disposable != null && user.safeInstallmentRatio ? disposable * parseFloat(user.safeInstallmentRatio) : null

  const handleStartEdit = () => {
    setIncomeCurrency(user.incomeCurrency ?? 'USD')
    setIncome(user.monthlyIncome ?? '')
    setExpenses(user.monthlyExpenses ?? '')
    setRatio(user.safeInstallmentRatio ?? '0.25')
    setEditing(true)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await usersApi.updateProfile({
        incomeCurrency: incomeCurrency || undefined,
        monthlyIncome: income || undefined,
        monthlyExpenses: expenses || undefined,
        safeInstallmentRatio: ratio || undefined,
      })
      const current = useAuthStore.getState()
      useAuthStore.getState().setAuth(current.accessToken!, {
        ...current.user!,
        incomeCurrency: incomeCurrency || undefined,
        monthlyIncome: income || undefined,
        monthlyExpenses: expenses || undefined,
        safeInstallmentRatio: ratio || undefined,
      }, current.tenant!)
      toast.success('Financial profile updated')
      setEditing(false)
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Section
      title="Financial Profile"
      action={
        !editing ? (
          <button onClick={handleStartEdit} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Edit financial profile">
            <Pencil className="h-4 w-4" />
          </button>
        ) : null
      }
    >
      {!editing ? (
        hasProfile ? (
          <>
            <div className="grid gap-4 sm:grid-cols-4">
              <div className="rounded-lg border bg-muted/30 p-4">
                <p className="text-xs font-medium text-muted-foreground">Currency</p>
                <p className="mt-1 text-lg font-semibold">{incomeCcy}</p>
              </div>
              <div className="rounded-lg border bg-muted/30 p-4">
                <p className="text-xs font-medium text-muted-foreground">Monthly Income</p>
                <p className="mt-1 text-lg font-semibold">{formatCurrency(user.monthlyIncome!, incomeCcy, 0)}</p>
              </div>
              <div className="rounded-lg border bg-muted/30 p-4">
                <p className="text-xs font-medium text-muted-foreground">Monthly Expenses</p>
                <p className="mt-1 text-lg font-semibold">{formatCurrency(user.monthlyExpenses ?? '0', incomeCcy, 0)}</p>
              </div>
              <div className="rounded-lg border bg-muted/30 p-4">
                <p className="text-xs font-medium text-muted-foreground">Max Safe Instalment</p>
                <p className="mt-1 text-lg font-semibold text-emerald-600 dark:text-emerald-400">{maxSafe != null ? formatCurrency(maxSafe, incomeCcy, 0) : '—'}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{((parseFloat(user.safeInstallmentRatio ?? '0.25')) * 100).toFixed(0)}% of {disposable != null ? formatCurrency(disposable, incomeCcy, 0) : '—'} disposable</p>
              </div>
            </div>
            <p className="mt-3 text-[12px] text-muted-foreground">
              For affordability checks in portfolios with a different currency, set the conversion on the{' '}
              <a href="/exchange-rates" className="text-primary hover:underline">Exchange Rates page</a>.
            </p>
          </>
        ) : (
          <div className="flex items-start gap-3 rounded-lg border border-dashed p-4">
            <Wallet className="h-5 w-5 text-muted-foreground mt-0.5" />
            <div>
              <p className="text-sm font-medium">No financial profile configured</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Set your income and expenses to see affordability checks when creating loans.</p>
              <button onClick={handleStartEdit} className="mt-2 text-xs font-medium text-primary hover:underline">Set up now</button>
            </div>
          </div>
        )
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">Used to calculate whether you can afford a new loan. Amounts will be auto-converted to each portfolio's currency.</p>
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Income Currency</label>
              <select value={incomeCurrency} onChange={(e) => setIncomeCurrency(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                {CURRENCIES_FOR_PROFILE.map((c) => <option key={c.code} value={c.code}>{c.symbol} {c.code}</option>)}
              </select>
              <p className="text-[11px] text-muted-foreground">Currency your income is received in</p>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Monthly Income</label>
              <input type="number" step="0.01" value={income} onChange={(e) => setIncome(e.target.value)} placeholder="0.00" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Monthly Expenses</label>
              <input type="number" step="0.01" value={expenses} onChange={(e) => setExpenses(e.target.value)} placeholder="0.00" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Safe Instalment Ratio</label>
              <div className="relative">
                <input type="number" step="0.01" min="0" max="1" value={ratio} onChange={(e) => setRatio(e.target.value)} placeholder="0.25" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{ratio ? `${(parseFloat(ratio) * 100).toFixed(0)}%` : ''}</span>
              </div>
              <p className="text-[11px] text-muted-foreground">Max % of disposable income for loan repayments</p>
            </div>
          </div>
          <div className="flex gap-3">
            <button onClick={handleSave} disabled={saving} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
              {saving ? 'Saving...' : 'Save'}
            </button>
            <button onClick={() => setEditing(false)} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">Cancel</button>
          </div>
        </div>
      )}
    </Section>
  )
}

/* ═══════════════════════════════════════════════════════
   Shared Components
   ═══════════════════════════════════════════════════════ */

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

