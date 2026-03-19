import { useState, useRef, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { GoogleLogin } from '@react-oauth/google'
import { useRequestOtp, useVerifyOtp, useGoogleAuth } from '@/hooks/useAuth'
import { ArrowRight } from './Icons'
import { cn } from '@/lib/utils'
import type { TenantAccount } from '@/api/auth.api'

export default function AuthSection() {
  const [authEmail, setAuthEmail] = useState('')
  const [authStep, setAuthStep] = useState<'email' | 'otp'>('email')
  const [otpValues, setOtpValues] = useState(['', '', '', '', '', ''])
  const [tenants, setTenants] = useState<TenantAccount[] | null>(null)
  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null)
  const [otpExpiresAt, setOtpExpiresAt] = useState<number | null>(null)
  const [resendCooldownUntil, setResendCooldownUntil] = useState<number | null>(null)
  const [now, setNow] = useState(Date.now())
  const otpRefs = useRef<(HTMLInputElement | null)[]>([])
  const requestOtp = useRequestOtp()
  const verifyOtp = useVerifyOtp()
  const googleAuth = useGoogleAuth()

  useEffect(() => {
    if (authStep !== 'otp') return
    const interval = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(interval)
  }, [authStep])

  const otpSecondsLeft = useMemo(() => {
    if (!otpExpiresAt) return 0
    return Math.max(0, Math.ceil((otpExpiresAt - now) / 1000))
  }, [otpExpiresAt, now])

  const resendCooldownLeft = useMemo(() => {
    if (!resendCooldownUntil) return 0
    return Math.max(0, Math.ceil((resendCooldownUntil - now) / 1000))
  }, [resendCooldownUntil, now])

  const otpExpired = otpExpiresAt !== null && otpSecondsLeft === 0

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m}:${s.toString().padStart(2, '0')}`
  }

  const startOtpTimers = (expiresIn: number, cooldown: number) => {
    const t = Date.now()
    setOtpExpiresAt(t + expiresIn * 1000)
    setResendCooldownUntil(t + cooldown * 1000)
    setNow(t)
  }

  const handleAuthSend = () => {
    if (!authEmail || !authEmail.includes('@')) return
    requestOtp.mutate(authEmail, {
      onSuccess: (response) => {
        const data = response.data?.data
        startOtpTimers(data?.expiresInSeconds ?? 600, data?.resendCooldownSeconds ?? 30)
        if (data?.requiresTenantSelection && data?.tenants?.length) {
          setTenants(data.tenants)
          setSelectedTenantId(null)
        } else {
          setTenants(null)
          setSelectedTenantId(null)
        }
        setAuthStep('otp')
      },
    })
  }

  const handleResendOtp = () => {
    if (resendCooldownLeft > 0) return
    if (verifyOtp.isError) verifyOtp.reset()
    setOtpValues(['', '', '', '', '', ''])
    requestOtp.mutate(authEmail, {
      onSuccess: (response) => {
        const data = response.data?.data
        startOtpTimers(data?.expiresInSeconds ?? 600, data?.resendCooldownSeconds ?? 30)
        if (data?.requiresTenantSelection && data?.tenants?.length) {
          setTenants(data.tenants)
        }
        otpRefs.current[0]?.focus()
      },
    })
  }

  const handleOtpChange = (index: number, value: string) => {
    if (value.length > 1) return
    if (verifyOtp.isError) verifyOtp.reset()
    const newOtp = [...otpValues]
    newOtp[index] = value
    setOtpValues(newOtp)
    if (value && index < 5) {
      otpRefs.current[index + 1]?.focus()
    }
  }

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpValues[index] && index > 0) {
      otpRefs.current[index - 1]?.focus()
    }
  }

  const handleVerifyOtp = () => {
    const code = otpValues.join('')
    if (code.length === 6) {
      verifyOtp.mutate({ email: authEmail, code, tenantId: selectedTenantId || undefined })
    }
  }

  const isAuthenticating = verifyOtp.isPending || googleAuth.isPending

  return (
    <section id="auth-section">
      <div className="hero-grid-bg" />
      <div className="auth-glow" />
      <div className="container">
        <div className="auth-inner reveal">
          <div className="section-tag" style={{ marginBottom: 16, justifyContent: 'center' }}><span className="tag tag-dark">Get Started</span></div>
          <h2 className="auth-title">Start managing your loans today</h2>
          <p className="auth-sub">Join private lenders, investment clubs, and fund managers who've replaced their spreadsheets with RepayIntel.</p>
          <div className="auth-card" style={{ position: 'relative' }}>
            {isAuthenticating && (
              <div className="auth-loading-overlay">
                <div className="auth-loading-spinner" />
                <p className="auth-loading-text">Signing you in...</p>
              </div>
            )}
            {authStep === 'email' ? (
              <>
                <GoogleLogin
                  onSuccess={(credentialResponse) => {
                    if (credentialResponse.credential) {
                      googleAuth.mutate(credentialResponse.credential)
                    }
                  }}
                  onError={() => {
                    toast.error('Google sign-in failed')
                  }}
                  width="100%"
                  text="continue_with"
                  shape="rectangular"
                  theme="outline"
                />
                <div className="auth-divider"><span>or continue with email</span></div>
                <input
                  className="auth-input"
                  type="email"
                  placeholder="Enter your email address"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAuthSend()}
                />
                <button className="btn-auth-send" type="button" onClick={handleAuthSend}>
                  Send OTP <ArrowRight />
                </button>
              </>
            ) : (
              <>
                <button className="auth-back-link" onClick={() => { setAuthStep('email'); setOtpValues(['', '', '', '', '', '']); setTenants(null); setSelectedTenantId(null) }}>
                  &#8592; Back
                </button>
                <p className="auth-otp-desc">
                  Enter the 6-digit code sent to <strong>{authEmail}</strong>
                </p>
                {tenants && tenants.length > 1 && (
                  <div className="space-y-2 mb-4">
                    <p className="text-sm font-medium text-center">Select workspace</p>
                    {tenants.map((t) => (
                      <button
                        key={t.tenantId}
                        onClick={() => setSelectedTenantId(t.tenantId)}
                        className={cn(
                          'w-full rounded-lg border p-3 text-left transition-colors',
                          selectedTenantId === t.tenantId
                            ? 'border-primary bg-primary/5'
                            : 'hover:bg-muted/50'
                        )}
                      >
                        <p className="text-sm font-medium">{t.tenantName}</p>
                        <p className="text-xs text-muted-foreground capitalize">{t.role.toLowerCase()}</p>
                      </button>
                    ))}
                  </div>
                )}
                <div className="auth-otp-row">
                  <div className="auth-otp-group">
                    {otpValues.map((val, i) => (
                      <input
                        key={i}
                        ref={(el) => { otpRefs.current[i] = el }}
                        className="auth-otp-input"
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={val}
                        onChange={(e) => handleOtpChange(i, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(i, e)}
                      />
                    ))}
                  </div>
                  {otpValues.some(v => v) && (
                    <button
                      className="auth-otp-clear"
                      type="button"
                      onClick={() => { setOtpValues(['', '', '', '', '', '']); otpRefs.current[0]?.focus() }}
                      aria-label="Clear OTP"
                      title="Clear"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                      </svg>
                    </button>
                  )}
                </div>
                {verifyOtp.isError && (
                  <p className="auth-otp-error">
                    {(verifyOtp.error as any)?.response?.data?.message || 'Invalid or expired code'}
                  </p>
                )}
                <button className="btn-auth-send" type="button" onClick={handleVerifyOtp} disabled={otpExpired}>
                  {otpExpired ? 'Code Expired' : 'Verify'} {!otpExpired && <ArrowRight />}
                </button>
                <div className="auth-otp-meta">
                  {otpSecondsLeft > 0 && (
                    <span className="auth-otp-timer">
                      Code expires in {formatTime(otpSecondsLeft)}
                    </span>
                  )}
                  {otpExpired && (
                    <span className="auth-otp-expired">Code has expired</span>
                  )}
                  <span className="auth-otp-resend">
                    Didn't get the code?{' '}
                    {resendCooldownLeft > 0 ? (
                      <span className="auth-otp-resend-wait">Resend in {resendCooldownLeft}s</span>
                    ) : (
                      <button type="button" className="auth-otp-resend-btn" onClick={handleResendOtp} disabled={requestOtp.isPending}>
                        {requestOtp.isPending ? 'Sending...' : 'Resend'}
                      </button>
                    )}
                  </span>
                </div>
              </>
            )}
            <p className="auth-terms">
              By continuing you agree to our <Link to="/terms">Terms of Service</Link> and <Link to="/privacy-policy">Privacy Policy</Link>.<br/>
              Your data is encrypted and never shared with third parties.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
