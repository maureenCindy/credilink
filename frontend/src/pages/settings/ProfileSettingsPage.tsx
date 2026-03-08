import { useAuthStore } from '@/stores/auth.store'
import { ROLE_LABELS } from '@/lib/constants'

export default function ProfileSettingsPage() {
  const user = useAuthStore((s) => s.user)
  const tenant = useAuthStore((s) => s.tenant)

  if (!user) {
    return null
  }

  const fields = [
    { label: 'First Name', value: user.firstName },
    { label: 'Last Name', value: user.lastName },
    { label: 'Email', value: user.email },
    { label: 'Phone', value: user.phone ?? 'Not provided' },
    { label: 'Role', value: ROLE_LABELS[user.role] },
    { label: 'Organization', value: tenant?.name ?? '-' },
  ]

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Profile Settings</h1>
        <p className="text-sm text-muted-foreground">
          View your account information.
        </p>
      </div>

      <div className="rounded-lg border bg-card p-6 shadow-sm">
        <div className="mb-6 flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-xl font-semibold text-primary-foreground">
            {user.firstName.charAt(0)}
            {user.lastName.charAt(0)}
          </div>
          <div>
            <p className="text-lg font-semibold">
              {user.firstName} {user.lastName}
            </p>
            <p className="text-sm text-muted-foreground">{ROLE_LABELS[user.role]}</p>
          </div>
        </div>

        <dl className="divide-y">
          {fields.map((field) => (
            <div key={field.label} className="flex justify-between py-3">
              <dt className="text-sm font-medium text-muted-foreground">
                {field.label}
              </dt>
              <dd className="text-sm font-medium">{field.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="rounded-lg border bg-card p-6 shadow-sm">
        <h2 className="text-base font-semibold">Security</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Two-factor authentication is{' '}
          <span className={user.is2faEnabled ? 'text-green-600' : 'text-amber-600'}>
            {user.is2faEnabled ? 'enabled' : 'disabled'}
          </span>
          .
        </p>
      </div>
    </div>
  )
}
