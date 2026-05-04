import { useState } from 'react'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth.store'
import { useUiStore } from '@/stores/ui.store'
import { usersApi } from '@/api/users.api'
import { ROLE_LABELS } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { Pencil, X, Sun, Moon, Monitor } from 'lucide-react'

export default function ProfilePage() {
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
    <div className="w-full space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Profile</h1>
        <p className="text-sm text-muted-foreground">
          View and manage your account information.
        </p>
      </div>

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
          Choose how RepayIntel app looks to you.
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

      {/* Privacy */}
      <Section title="Privacy">
        <p className="mb-4 text-sm text-muted-foreground">
          Learn how your information is protected when using RepayIntel.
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
                onClick={() => { setStep('disable'); setCode(''); setError('') }}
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
            <div className="rounded-lg border bg-white p-4 dark:bg-zinc-100">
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

function FieldDisplay({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-medium">{value}</p>
    </div>
  )
}
