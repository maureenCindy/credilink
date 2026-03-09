import { useState } from 'react'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth.store'
import { useUiStore } from '@/stores/ui.store'
import { usePlanUsage, useTenantInfo } from '@/hooks/useTenant'
import { useLogout } from '@/hooks/useAuth'
import { usersApi } from '@/api/users.api'
import { ROLE_LABELS } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { Sun, Moon, Monitor } from 'lucide-react'

const TABS = ['General', 'Account', 'Billing', 'Plan Usage', 'Privacy'] as const
type Tab = (typeof TABS)[number]

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<Tab>('General')

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage your account, billing, and preferences.
        </p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 overflow-x-auto border-b">
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              'whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors',
              activeTab === tab
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === 'General' && <GeneralTab />}
      {activeTab === 'Account' && <AccountTab />}
      {activeTab === 'Billing' && <BillingTab />}
      {activeTab === 'Plan Usage' && <PlanUsageTab />}
      {activeTab === 'Privacy' && <PrivacyTab />}
    </div>
  )
}

/* ─── General Tab ─── */
function GeneralTab() {
  const user = useAuthStore((s) => s.user)
  const tenant = useAuthStore((s) => s.tenant)
  const theme = useUiStore((s) => s.theme)
  const setTheme = useUiStore((s) => s.setTheme)

  if (!user) return null

  return (
    <div className="space-y-6">
      {/* Profile */}
      <Section title="Profile">
        <div className="mb-4 flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-xl font-semibold text-primary-foreground">
            {user.firstName.charAt(0)}{user.lastName.charAt(0)}
          </div>
          <div>
            <p className="font-semibold">{user.firstName} {user.lastName}</p>
            <p className="text-sm text-muted-foreground">{ROLE_LABELS[user.role]}</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FieldDisplay label="Full Name" value={`${user.firstName} ${user.lastName}`} />
          <FieldDisplay label="Email" value={user.email} />
          <FieldDisplay label="Phone" value={user.phone ?? 'Not provided'} />
          <FieldDisplay label="Organization" value={tenant?.name ?? '-'} />
        </div>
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
    </div>
  )
}

/* ─── Account Tab ─── */
function AccountTab() {
  const logout = useLogout()
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  return (
    <div className="space-y-6">
      <TwoFactorSection />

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

/* ─── Billing Tab ─── */
function BillingTab() {
  const { data: usage, isLoading } = usePlanUsage()
  const { data: tenant } = useTenantInfo()

  if (isLoading) {
    return <div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div>
  }

  const planDescriptions: Record<string, string> = {
    STARTER: '5 investors, 10 loans, 2 users',
    PROFESSIONAL: '25 investors, unlimited loans, 5 users',
    ENTERPRISE: 'Unlimited investors, loans, and users',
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
      // Update user state
      useAuthStore.getState().setAuth(
        useAuthStore.getState().accessToken!,
        useAuthStore.getState().refreshToken!,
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
        useAuthStore.getState().refreshToken!,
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

          {/* QR Code via external service */}
          <div className="flex justify-center">
            <div className="rounded-lg border bg-white p-4">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(qrCodeUri)}`}
                alt="2FA QR Code"
                className="h-[200px] w-[200px]"
              />
            </div>
          </div>

          {/* Manual entry secret */}
          <div className="rounded-lg border bg-muted/50 p-3">
            <p className="mb-1 text-xs font-medium text-muted-foreground">
              Can't scan the QR code? Enter this key manually:
            </p>
            <p className="select-all break-all font-mono text-sm font-medium">{secret}</p>
          </div>

          {/* Verification input */}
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
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border bg-card p-6">
      <h2 className="mb-4 text-base font-semibold">{title}</h2>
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
