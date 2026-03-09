import { useState, useRef, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router-dom'
import { loginSchema, type LoginFormData } from '@/schemas/auth.schema'
import { useLogin } from '@/hooks/useAuth'

export default function LoginPage() {
  const login = useLogin()
  const [requires2fa, setRequires2fa] = useState(false)
  const [totpCode, setTotpCode] = useState('')
  const [credentials, setCredentials] = useState<LoginFormData | null>(null)
  const totpInputRef = useRef<HTMLInputElement>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  })

  useEffect(() => {
    if (requires2fa && totpInputRef.current) {
      totpInputRef.current.focus()
    }
  }, [requires2fa])

  const onSubmit = (data: LoginFormData) => {
    setCredentials(data)
    login.mutate(data, {
      onError: (error: any) => {
        const responseData = error?.response?.data
        if (responseData?.status === 403 && responseData?.data?.requires2fa) {
          setRequires2fa(true)
        }
      },
    })
  }

  const onSubmit2fa = (e: React.FormEvent) => {
    e.preventDefault()
    if (!credentials || !totpCode.trim()) return

    login.mutate(
      { ...credentials, totpCode } as any,
    )
  }

  if (requires2fa) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="w-full max-w-md space-y-8">
          <div className="text-center">
            <h1 className="text-3xl font-bold tracking-tight">Tenora</h1>
            <p className="mt-1 text-sm text-muted-foreground italic">From agreement to maturity.</p>
            <p className="mt-3 text-muted-foreground">
              Two-factor authentication
            </p>
          </div>

          <form onSubmit={onSubmit2fa} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="totpCode" className="text-sm font-medium">
                Authentication Code
              </label>
              <p className="text-sm text-muted-foreground">
                Enter the 6-digit code from your authenticator app.
              </p>
              <input
                ref={totpInputRef}
                id="totpCode"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-center text-lg tracking-widest ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="000000"
              />
            </div>

            {login.isError && !(login.error as any)?.response?.data?.data?.requires2fa && (
              <p className="text-sm text-destructive">
                {(login.error as any)?.response?.data?.message || 'Invalid code. Please try again.'}
              </p>
            )}

            <button
              type="submit"
              disabled={login.isPending || totpCode.length !== 6}
              className="inline-flex h-10 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {login.isPending ? 'Verifying...' : 'Verify'}
            </button>

            <button
              type="button"
              onClick={() => {
                setRequires2fa(false)
                setTotpCode('')
                login.reset()
              }}
              className="inline-flex h-10 w-full items-center justify-center rounded-md border border-input px-4 text-sm font-medium hover:bg-accent"
            >
              Back to login
            </button>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <h1 className="text-3xl font-bold tracking-tight">Tenora</h1>
          <p className="mt-1 text-sm text-muted-foreground italic">From agreement to maturity.</p>
          <p className="mt-3 text-muted-foreground">
            Sign in to your account
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="email" className="text-sm font-medium">
              Email
            </label>
            <input
              id="email"
              type="email"
              {...register('email')}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              placeholder="you@example.com"
            />
            {errors.email && (
              <p className="text-sm text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="password" className="text-sm font-medium">
              Password
            </label>
            <input
              id="password"
              type="password"
              {...register('password')}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              placeholder="Enter your password"
            />
            {errors.password && (
              <p className="text-sm text-destructive">{errors.password.message}</p>
            )}
          </div>

          {login.isError && !(login.error as any)?.response?.data?.data?.requires2fa && (
            <p className="text-sm text-destructive">
              {(login.error as any)?.response?.data?.message || 'Login failed'}
            </p>
          )}

          <button
            type="submit"
            disabled={login.isPending}
            className="inline-flex h-10 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {login.isPending ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <div className="text-center text-sm">
          <Link to="/forgot-password" className="text-primary hover:underline">
            Forgot your password?
          </Link>
        </div>
        <div className="text-center text-sm text-muted-foreground">
          Don't have an account?{' '}
          <Link to="/signup" className="text-primary hover:underline">
            Register your organization
          </Link>
        </div>
      </div>
    </div>
  )
}
