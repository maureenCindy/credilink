import { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { toast } from 'sonner'
import { GoogleLogin } from '@react-oauth/google'
import { useAuthStore } from '@/stores/auth.store'
import { useUiStore } from '@/stores/ui.store'
import { useRequestOtp, useVerifyOtp, useGoogleAuth } from '@/hooks/useAuth'
import './landing.css'

const FAQ_DATA = [
  ['Do I need accounting knowledge?', 'No. RepayIntel is designed for operational loan tracking, not accounting. If you can manage a spreadsheet, you can use RepayIntel. The platform handles all interest calculations automatically.'],
  ['Can I use my own loan agreement templates?', 'Yes. Upload your own DOCX or PDF templates with merge field tokens. RepayIntel automatically fills in investor details, loan terms, and dates when generating each agreement.'],
  ['How does the signing process work?', 'RepayIntel generates a populated agreement PDF and can automatically email it to your investor and witness. Once all parties have signed, you or your staff upload the scanned document to activate the loan.'],
  ['Can I control what my staff can see?', 'Yes — in detail. You can create staff groups with specific permissions and control which investor fields and loan details each group can view, down to individual fields on the Max plan.'],
  ['How are repayments tracked?', 'Each scheduled repayment automatically generates a task. Staff claim the task, process the payment, upload proof, and you verify — all within the platform. The schedule updates in real time.'],
  ['What currencies are supported?', 'USD, ZAR, GBP, EUR, ZWG, and more. Exchange rates are captured at each transaction point so your reporting is always accurate.'],
  ['Can I export my data?', 'Yes. Pro and Max plans support CSV and PDF exports for repayment schedules, portfolio reports, and investor statements.'],
  ['Is my data private from my staff?', 'Absolutely. Field-level permissions let you control exactly which investor and loan fields each staff group can see. Sensitive fields like bank account numbers and national IDs can be hidden from all staff.'],
]

const SCREENSHOT_TABS = ['dashboard', 'loans', 'tasks'] as const
type ScreenshotTab = (typeof SCREENSHOT_TABS)[number]

const BrandMark = ({ size = 28, light = false }: { size?: number; light?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 80 90" fill="none">
    <defs>
      <linearGradient id="bm-shield" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#0f3460"/>
        <stop offset="100%" stopColor="#1e3a8a"/>
      </linearGradient>
    </defs>
    <path d="M40 2 L4 16 L4 44 C4 70 22 85 40 90 C58 85 76 70 76 44 L76 16 Z"
      fill={light ? 'rgba(255,255,255,0.07)' : 'url(#bm-shield)'}/>
    <path d="M40 2 L4 16 L4 44 C4 70 22 85 40 90"
      fill="none" stroke="#1d4ed8" strokeWidth="3" opacity="0.8"/>
    <path d="M40 2 L76 16 L76 44 C76 70 58 85 40 90"
      fill="none" stroke="#10b981" strokeWidth="3" opacity="0.9"/>
    <path d="M32 15 L40 6 L48 15"
      fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
    <polyline points="2,48 12,48 20,30 30,65 38,42 46,55 52,45 58,48 68,48 74,30 78,48"
      fill="none" stroke="#10b981" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
    <circle cx="40" cy="48" r="5" fill="#10b981"/>
    <circle cx="40" cy="48" r="2" fill="white"/>
  </svg>
)

const ArrowRight = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
    <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
)

export default function LandingPage() {
  const navigate = useNavigate()
  const { accessToken: token } = useAuthStore()
  const { theme, setTheme } = useUiStore()
  const [navScrolled, setNavScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<ScreenshotTab>('dashboard')
  const [openFaq, setOpenFaq] = useState<number | null>(null)
  const [cookieVisible, setCookieVisible] = useState(true)
  const [authEmail, setAuthEmail] = useState('')
  const [authStep, setAuthStep] = useState<'email' | 'otp'>('email')
  const [otpValues, setOtpValues] = useState(['', '', '', '', '', ''])
  const [otpExpiresAt, setOtpExpiresAt] = useState<number | null>(null)
  const [resendCooldownUntil, setResendCooldownUntil] = useState<number | null>(null)
  const [now, setNow] = useState(Date.now())
  const rpiFillRef = useRef<HTMLDivElement>(null)
  const otpRefs = useRef<(HTMLInputElement | null)[]>([])
  const requestOtp = useRequestOtp()
  const verifyOtp = useVerifyOtp()
  const googleAuth = useGoogleAuth()

  // Tick every second for countdown timers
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

  // Redirect if already authenticated
  useEffect(() => {
    if (token) {
      navigate('/dashboard', { replace: true })
    }
  }, [token, navigate])

  // Scroll effects
  useEffect(() => {
    const handleScroll = () => setNavScrolled(window.scrollY > 40)
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // Scroll reveal
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) e.target.classList.add('visible')
        })
      },
      { threshold: 0.12 }
    )
    document.querySelectorAll('.landing-page .reveal').forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [])

  // RPI animation
  useEffect(() => {
    const timer = setTimeout(() => {
      rpiFillRef.current?.classList.add('animate')
    }, 800)
    return () => clearTimeout(timer)
  }, [])

  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)

  const toggleTheme = useCallback(() => {
    setTheme(isDark ? 'light' : 'dark')
  }, [isDark, setTheme])

  const scrollTo = useCallback((id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }, [])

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
      verifyOtp.mutate({ email: authEmail, code })
    }
  }

  return (
    <div className="landing-page">
      {/* ══ NAVIGATION ══ */}
      <nav id="navbar" className={navScrolled ? 'scrolled' : ''}>
        <div className="nav-inner">
          <a href="#" className="nav-logo" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>
            <div className="nav-logo-mark">
              <BrandMark size={28} />
            </div>
            <span className="nav-logo-text">Repay<span className="logo-accent">Intel</span></span>
          </a>
          <ul className="nav-links">
            <li><a href="#features" onClick={(e) => { e.preventDefault(); scrollTo('features') }}>Features</a></li>
            <li><a href="#how-it-works" onClick={(e) => { e.preventDefault(); scrollTo('how-it-works') }}>How it Works</a></li>
            <li><a href="#pricing" onClick={(e) => { e.preventDefault(); scrollTo('pricing') }}>Pricing</a></li>
          </ul>
          <div className="nav-actions">
            <button
              className="btn-theme-toggle"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {isDark ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
                </svg>
              )}
            </button>
            <a href="#auth-section" className="btn-nav-signin" onClick={(e) => { e.preventDefault(); scrollTo('auth-section') }}>Sign In</a>
            <a href="#auth-section" className="btn-nav-cta" onClick={(e) => { e.preventDefault(); scrollTo('auth-section') }}>Try Free</a>
          </div>
          <button
            className="nav-mobile-toggle"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? (
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            ) : (
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>
              </svg>
            )}
          </button>
        </div>
      </nav>

      {/* ══ MOBILE DRAWER ══ */}
      {mobileMenuOpen && <div className="mobile-overlay" onClick={() => setMobileMenuOpen(false)} />}
      <div className={`mobile-drawer ${mobileMenuOpen ? 'open' : ''}`}>
        <ul className="mobile-drawer-links">
          <li><a href="#features" onClick={(e) => { e.preventDefault(); setMobileMenuOpen(false); scrollTo('features') }}>Features</a></li>
          <li><a href="#how-it-works" onClick={(e) => { e.preventDefault(); setMobileMenuOpen(false); scrollTo('how-it-works') }}>How it Works</a></li>
          <li><a href="#pricing" onClick={(e) => { e.preventDefault(); setMobileMenuOpen(false); scrollTo('pricing') }}>Pricing</a></li>
        </ul>
        <div className="mobile-drawer-actions">
          <a href="#auth-section" className="mobile-drawer-signin" onClick={(e) => { e.preventDefault(); setMobileMenuOpen(false); scrollTo('auth-section') }}>Sign In</a>
          <a href="#auth-section" className="mobile-drawer-cta" onClick={(e) => { e.preventDefault(); setMobileMenuOpen(false); scrollTo('auth-section') }}>Try Free</a>
          <button className="mobile-drawer-theme" onClick={toggleTheme}>
            {isDark ? (
              <>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
                </svg>
                Light Mode
              </>
            ) : (
              <>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
                </svg>
                Dark Mode
              </>
            )}
          </button>
        </div>
      </div>

      {/* ══ HERO ══ */}
      <section id="hero">
        <div className="hero-grid-bg" />
        <div className="hero-glow" />
        <div className="hero-glow-2" />
        <div className="hero-inner">
          <div className="hero-content">
            <div className="hero-eyebrow">
              <span className="tag tag-dark">
                <svg width="6" height="6" viewBox="0 0 6 6" fill="currentColor"><circle cx="3" cy="3" r="3"/></svg>
                Loan Management Platform
              </span>
            </div>
            <h1 className="hero-title">Manage investor loans<br/><em>without spreadsheets</em></h1>
            <p className="hero-sub">Track investors, automate repayment schedules, assign tasks to your team, and manage your entire loan portfolio from one secure platform.</p>
            <div className="hero-actions">
              <a href="#auth-section" className="btn-hero-primary" onClick={(e) => { e.preventDefault(); scrollTo('auth-section') }}>
                Start Free <ArrowRight />
              </a>
              <a href="#how-it-works" className="btn-hero-ghost" onClick={(e) => { e.preventDefault(); scrollTo('how-it-works') }}>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.2"/><path d="M6.5 5.5l4 2.5-4 2.5V5.5z" fill="currentColor"/></svg>
                See How it Works
              </a>
            </div>
            <div className="hero-trust">
              <div className="hero-trust-item">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 1L2 3.5V7C2 10 4.5 12.8 7 13.5C9.5 12.8 12 10 12 7V3.5L7 1Z" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2"/><path d="M5 7l1.5 1.5L9 5" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2" strokeLinecap="round"/></svg>
                Encrypted &amp; secure
              </div>
              <div className="hero-trust-item">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><circle cx="7" cy="7" r="5.5" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2"/><path d="M7 4v3.5l2 1.5" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2" strokeLinecap="round"/></svg>
                No card required
              </div>
              <div className="hero-trust-item">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 1.5C5 1.5 2.5 3 2.5 6.5C2.5 9.5 5 12 7 12.5C9 12 11.5 9.5 11.5 6.5C11.5 3 9 1.5 7 1.5Z" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2"/></svg>
                Used by lenders worldwide
              </div>
            </div>
          </div>

          {/* Dashboard Mockup */}
          <div className="hero-visual">
            <div className="dashboard-mockup">
              <div className="mockup-float">● Live</div>
              <div className="mockup-topbar">
                <span className="mockup-title">Portfolio Overview</span>
                <span className="mockup-date">10 Mar 2026</span>
              </div>
              <div className="mockup-kpis">
                <div className="mockup-kpi">
                  <div className="mockup-kpi-label">Total Investors</div>
                  <div className="mockup-kpi-value">8</div>
                  <div className="mockup-kpi-sub">&#8593; 2 this month</div>
                </div>
                <div className="mockup-kpi">
                  <div className="mockup-kpi-label">Active Loans</div>
                  <div className="mockup-kpi-value">14</div>
                  <div className="mockup-kpi-sub">&#8593; 3 this month</div>
                </div>
                <div className="mockup-kpi">
                  <div className="mockup-kpi-label">Portfolio Value</div>
                  <div className="mockup-kpi-value">$342k</div>
                  <div className="mockup-kpi-sub">&#8593; 12.4% vs last mo</div>
                </div>
                <div className="mockup-kpi">
                  <div className="mockup-kpi-label">Due This Month</div>
                  <div className="mockup-kpi-value">$28k</div>
                  <div className="mockup-kpi-sub" style={{ color: 'var(--secondary)' }}>3 repayments</div>
                </div>
              </div>
              <div className="mockup-rpi">
                <div className="mockup-rpi-top">
                  <span className="mockup-rpi-label">Repayment Pressure Index</span>
                  <span className="mockup-rpi-score">Healthy — 2.6x</span>
                </div>
                <div className="rpi-track"><div className="rpi-fill" ref={rpiFillRef} /></div>
              </div>
              <div className="mockup-tasks">
                <div className="mockup-task">
                  <div className="task-dot pending" />
                  <span className="task-text">LNMV150424 — Repayment due in 3 days</span>
                  <span className="task-amt">$10,051</span>
                </div>
                <div className="mockup-task">
                  <div className="task-dot due" />
                  <span className="task-text">LNQQ070824 — Signature pending</span>
                  <span className="task-amt">$60,000</span>
                </div>
                <div className="mockup-task">
                  <div className="task-dot ok" />
                  <span className="task-text">LNMT310124 — Payment verified &#10003;</span>
                  <span className="task-amt">$5,300</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ══ PROBLEM ══ */}
      <section id="problem">
        <div className="container">
          <div className="problem-grid">
            <div className="problem-visual reveal">
              <div className="spreadsheet-card" style={{ marginBottom: 16 }}>
                <div className="sheet-header">
                  <div className="sheet-header-dot" style={{ background: '#ef4444' }} />
                  <div className="sheet-header-dot" style={{ background: '#f59e0b' }} />
                  <div className="sheet-header-dot" style={{ background: '#22c55e' }} />
                  <span style={{ fontSize: 11, color: '#64748b', marginLeft: 4 }}>Investment_Tracker_FINAL_v3.xlsx</span>
                </div>
                <div className="sheet-row head">
                  <div className="sheet-cell">Investor</div>
                  <div className="sheet-cell">Loan</div>
                  <div className="sheet-cell">Principal</div>
                  <div className="sheet-cell">Due Date</div>
                  <div className="sheet-cell">Status</div>
                </div>
                <div className="sheet-row">
                  <div className="sheet-cell">Mutanda H.</div>
                  <div className="sheet-cell">LNMH090224</div>
                  <div className="sheet-cell">$34,000</div>
                  <div className="sheet-cell">28 Feb 25</div>
                  <div className="sheet-cell red">OVERDUE?</div>
                </div>
                <div className="sheet-row">
                  <div className="sheet-cell">Ncube T.</div>
                  <div className="sheet-cell">LNMV150424</div>
                  <div className="sheet-cell">$45,000</div>
                  <div className="sheet-cell">03 Jul 25</div>
                  <div className="sheet-cell green">Active</div>
                </div>
                <div className="sheet-row">
                  <div className="sheet-cell">??</div>
                  <div className="sheet-cell">LNNP310524</div>
                  <div className="sheet-cell">$7,321</div>
                  <div className="sheet-cell" style={{ color: '#f59e0b' }}>see tab 3</div>
                  <div className="sheet-cell red">*</div>
                </div>
                <div className="sheet-row">
                  <div className="sheet-cell" style={{ color: '#94a3b8', fontStyle: 'italic' }}>check WA</div>
                  <div className="sheet-cell">LNMT310124</div>
                  <div className="sheet-cell">$5,000</div>
                  <div className="sheet-cell">31 Jan 26</div>
                  <div className="sheet-cell" style={{ color: '#94a3b8' }}>unclear</div>
                </div>
              </div>
              <div className="arrow-connector">&#8595; replace this with &#8595;</div>
              <div className="dashboard-mini">
                <div className="dash-mini-kpis">
                  <div className="dash-mini-kpi">
                    <div className="dash-mini-label">Portfolio</div>
                    <div className="dash-mini-val">$160k</div>
                  </div>
                  <div className="dash-mini-kpi">
                    <div className="dash-mini-label">Pressure Index</div>
                    <div className="dash-mini-val" style={{ color: 'var(--lp-green)' }}>2.6x</div>
                  </div>
                </div>
                <div className="dash-mini-bar" style={{ marginBottom: 8 }}>
                  <div className="dash-mini-fill" style={{ width: '72%', background: 'var(--lp-green)', height: '100%' }} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, padding: '7px 10px', background: 'color-mix(in oklch, var(--lp-inv-text) 4%, transparent)', borderRadius: 6, border: '1px solid var(--lp-inv-border-faint)' }}>
                    <span style={{ color: 'var(--lp-inv-text-muted)' }}>LNMH090224 · Hopewell M.</span>
                    <span style={{ color: 'var(--lp-green)', fontWeight: 600 }}>Matured &#10003;</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, padding: '7px 10px', background: 'color-mix(in oklch, var(--lp-inv-text) 4%, transparent)', borderRadius: 6, border: '1px solid var(--lp-inv-border-faint)' }}>
                    <span style={{ color: 'var(--lp-inv-text-muted)' }}>LNMV150424 · Tendai N.</span>
                    <span style={{ color: 'var(--secondary)', fontWeight: 600 }}>Due in 3 days</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="problem-content reveal reveal-delay-2">
              <div className="section-tag"><span className="tag tag-light">The Problem</span></div>
              <h2 className="problem-title">Your spreadsheet is a liability, not a system.</h2>
              <ul className="problem-list">
                {[
                  ['Loans tracked across multiple files', 'Different versions, different tabs, no single source of truth — and anyone can accidentally overwrite it.'],
                  ['Missed repayment deadlines', 'No automated reminders means relying on memory. Late follow-ups damage investor relationships.'],
                  ['No structured staff workflow', "Chasing staff over WhatsApp to confirm payments isn't a process — it's chaos with extra steps."],
                  ['Sensitive investor data too exposed', "Everyone with file access can see bank details, IDs, and personal information that most staff shouldn't."],
                ].map(([title, desc], i) => (
                  <li key={i} className="problem-item">
                    <div className="problem-icon">{['📋', '⏰', '👥', '🔒'][i]}</div>
                    <div className="problem-text">
                      <h4>{title}</h4>
                      <p>{desc}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ══ SOLUTION ══ */}
      <section id="solution">
        <div className="container">
          <div className="solution-header reveal">
            <div className="section-tag"><span className="tag tag-light">The Solution</span></div>
            <h2 className="section-title">One platform. Every loan. Total control.</h2>
            <p className="section-sub">RepayIntel replaces the spreadsheet chaos with a structured, automated, and auditable loan management workflow.</p>
          </div>
          <div className="solution-grid">
            {[
              ['🏦', 'Investor management', 'Full investor profiles with KYC documents, next-of-kin, bank details, and multi-currency support — all securely stored and access-controlled.'],
              ['📄', 'Agreement workflow', 'Upload your own templates, auto-generate populated agreements, send for signatures, and activate loans — all in one connected flow.'],
              ['⚡', 'Automated repayment tasks', 'Every scheduled repayment becomes an assignable task. Staff process, upload proof, you verify. Nothing falls through the cracks.'],
              ['📊', 'Real-time dashboard', 'See your portfolio exposure, repayment pressure index, liquidity position, and upcoming obligations at a glance — every day.'],
              ['🔐', 'Field-level staff permissions', 'Invite team members and control exactly which investor details and loan fields each group can see — down to individual fields.'],
              ['🌍', 'Multi-currency support', 'Manage loans across USD, ZAR, GBP, EUR, ZWG and more. Exchange rates are captured at every transaction point.'],
            ].map(([icon, title, desc], i) => (
              <div key={i} className={`solution-card reveal reveal-delay-${(i % 3) + 1}`}>
                <div className="solution-card-icon">{icon}</div>
                <h3>{title}</h3>
                <p>{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ HOW IT WORKS ══ */}
      <section id="how-it-works">
        <div className="hero-grid-bg" />
        <div className="container hiw-inner">
          <div className="hiw-header reveal">
            <div className="section-tag"><span className="tag tag-dark">How it Works</span></div>
            <h2 className="section-title" style={{ color: 'var(--lp-inv-text)' }}>Up and running in three steps</h2>
            <p className="section-sub" style={{ color: 'var(--lp-inv-text-faint)' }}>No training required. No accountant needed. If you can manage a spreadsheet, you can manage RepayIntel.</p>
          </div>
          <div className="hiw-steps">
            {[
              ['Add your investors & loans', 'Onboard investors with full profiles, upload your agreement template, and create loan records with automatic interest calculations.'],
              ['Agreements get signed, loans go live', 'Generate a populated agreement, send it to the investor and witness, upload the signed copy, and the loan activates automatically.'],
              ['Track everything from one dashboard', 'Repayments become tasks for your team. Staff process and upload proof. You verify and the balance updates in real time.'],
            ].map(([title, desc], i) => (
              <div key={i} className={`hiw-step reveal reveal-delay-${i + 1}`}>
                <div className="hiw-step-num">{i + 1}</div>
                <h3>{title}</h3>
                <p>{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ FEATURES ══ */}
      <section id="features">
        <div className="container">
          <div className="features-header reveal">
            <div className="section-tag"><span className="tag tag-light">Features</span></div>
            <h2 className="section-title">Everything you need to manage private investor loans</h2>
          </div>
          <div className="features-grid">
            {[
              ['🏦', 'icon-teal', 'Investor Profiles', 'KYC documents, next-of-kin, bank details, preferred currency and communication channel — all in one place.'],
              ['📄', 'icon-teal', 'Loan Agreement Generator', 'Upload your own DOCX or PDF template. RepayIntel merges loan data automatically and sends it for signature.'],
              ['⚡', 'icon-green', 'Repayment Task Automation', 'Every scheduled repayment generates a task for your team automatically — no manual scheduling needed.'],
              ['📸', 'icon-amber', 'Proof of Payment Capture', 'Staff upload payment evidence against every task. You verify before any record is marked paid.'],
              ['📊', 'icon-purple', 'Repayment Pressure Index', 'Real-time gauge of your liquidity vs upcoming obligations. Know your safe borrow capacity at a glance.'],
              ['👥', 'icon-teal', 'Staff Permission Groups', 'Invite team members, create permission groups, and control exactly which fields each group can see.'],
              ['🌍', 'icon-green', 'Multi-Currency', 'USD, ZAR, GBP, EUR, ZWG and more. Exchange rates captured at each transaction point for accurate reporting.'],
              ['📋', 'icon-slate', 'Immutable Audit Trail', 'Every action logged — who did what, when, and from where. Nothing gets disputed without a record.'],
            ].map(([icon, iconClass, title, desc], i) => (
              <div key={i} className={`feature-card reveal reveal-delay-${(i % 4) + 1}`}>
                <div className={`feature-card-icon ${iconClass}`}>{icon}</div>
                <h4>{title}</h4>
                <p>{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ SCREENSHOTS ══ */}
      <section id="screenshots">
        <div className="hero-grid-bg" />
        <div className="container">
          <div className="screenshots-header reveal">
            <div className="section-tag"><span className="tag tag-dark">Product</span></div>
            <h2 className="section-title" style={{ color: 'var(--lp-inv-text)' }}>See the platform in action</h2>
            <p className="section-sub">A clean, focused interface built for daily operational use.</p>
          </div>
          <div className="screenshots-tabs reveal">
            {(['Dashboard', 'Loan Portfolio', 'Task Workflow'] as const).map((label, i) => (
              <button
                key={i}
                className={`ss-tab ${activeTab === SCREENSHOT_TABS[i] ? 'active' : ''}`}
                onClick={() => setActiveTab(SCREENSHOT_TABS[i])}
              >{label}</button>
            ))}
          </div>
          <div className="screenshots-display reveal reveal-delay-2">
            {/* Dashboard Tab */}
            <div className={`screenshot-panel ${activeTab === 'dashboard' ? 'active' : ''}`}>
              <div className="screen-mockup">
                <div className="screen-titlebar">
                  <div className="titlebar-dot" style={{ background: '#ef4444' }} />
                  <div className="titlebar-dot" style={{ background: '#f59e0b' }} />
                  <div className="titlebar-dot" style={{ background: '#22c55e' }} />
                  <span style={{ fontSize: 11, color: 'var(--lp-inv-text-faint)', marginLeft: 8 }}>RepayIntel — Owner Dashboard</span>
                </div>
                <div className="screen-content">
                  <div className="full-dash-grid">
                    {[
                      ['Total Investors', '8', '↑ 2 this month'],
                      ['Active Loans', '14', '↑ 3 this month'],
                      ['Portfolio Value', '$342k', '↑ 12.4%'],
                      ['RPI Score', '2.6x', 'Healthy'],
                    ].map(([label, val, change], i) => (
                      <div key={i} className="fdash-kpi">
                        <div className="fdash-kpi-label">{label}</div>
                        <div className="fdash-kpi-val" style={i === 3 ? { color: 'var(--lp-green)' } : undefined}>{val}</div>
                        <div className="fdash-kpi-change">{change}</div>
                      </div>
                    ))}
                  </div>
                  <div className="fdash-bottom">
                    <div className="fdash-chart-area">
                      <div className="fdash-chart-title">Monthly Repayments (USD)</div>
                      <div className="bar-chart">
                        {[40, 65, 55, 80, 45, 90].map((h, i) => (
                          <div key={i} className="bar" style={{ height: `${h}%`, background: i === 5 ? 'var(--primary)' : `color-mix(in oklch, var(--primary) ${20 + i * 5}%, transparent)` }} />
                        ))}
                      </div>
                    </div>
                    <div className="loan-list-area">
                      <div className="fdash-chart-title">Active Loans</div>
                      {[
                        ['LNMV150424 — Tendai N.', 'Active', 'status-active'],
                        ['LNMT310124 — Rutendo M.', 'Active', 'status-active'],
                        ['LNNP310524 — Blessing C.', 'Overdue', 'status-overdue'],
                        ['LNQQ200226 — Farai D.', 'Awaiting Sig.', 'status-pending'],
                      ].map(([name, status, cls], i) => (
                        <div key={i} className="loan-row">
                          <span className="loan-name">{name}</span>
                          <span className={`loan-status ${cls}`}>{status}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Loans Tab */}
            <div className={`screenshot-panel ${activeTab === 'loans' ? 'active' : ''}`}>
              <div className="screen-mockup">
                <div className="screen-titlebar">
                  <div className="titlebar-dot" style={{ background: '#ef4444' }} />
                  <div className="titlebar-dot" style={{ background: '#f59e0b' }} />
                  <div className="titlebar-dot" style={{ background: '#22c55e' }} />
                  <span style={{ fontSize: 11, color: 'var(--lp-inv-text-faint)', marginLeft: 8 }}>RepayIntel — Loan Portfolio</span>
                </div>
                <div className="screen-content">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--lp-inv-text)' }}>All Loans <span style={{ color: 'var(--lp-inv-text-faint)', fontWeight: 400, fontSize: 12 }}>14 total</span></span>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <div style={{ height: 32, padding: '0 12px', background: 'color-mix(in oklch, var(--lp-inv-text) 6%, transparent)', border: '1px solid var(--lp-inv-border)', borderRadius: 8, display: 'flex', alignItems: 'center', fontSize: 11.5, color: 'var(--lp-inv-text-faint)' }}>Filter by status &#9662;</div>
                      <div style={{ height: 32, padding: '0 12px', background: 'var(--primary)', borderRadius: 8, display: 'flex', alignItems: 'center', fontSize: 11.5, color: 'var(--lp-inv-text)', fontWeight: 600 }}>+ New Loan</div>
                    </div>
                  </div>
                  <div style={{ background: 'color-mix(in oklch, var(--lp-inv-text) 3%, transparent)', border: '1px solid var(--lp-inv-border-faint)', borderRadius: 10, overflow: 'hidden' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr 1fr 1fr 0.8fr', padding: '10px 16px', borderBottom: '1px solid var(--lp-inv-border-faint)' }}>
                      {['Loan Code', 'Investor', 'Principal', 'Maturity', 'Outstanding', 'Status'].map((h) => (
                        <span key={h} style={{ fontSize: 10, color: 'var(--lp-inv-text-faint)', textTransform: 'uppercase', letterSpacing: 0.5 }}>{h}</span>
                      ))}
                    </div>
                    {[
                      ['LNMV150424', 'Tendai Ncube', '$45,000', '03 Jul 2025', '$42,200', 'Active'],
                      ['LNMT310124', 'Rutendo Moyo', '$5,000', '31 Jan 2026', '$4,800', 'Active'],
                      ['LNNP310524', 'Blessing Choto', '$7,321', '28 Feb 2025', '$7,321', 'Overdue'],
                      ['LNQQ200226', 'Farai Dube', '$30,000', '20 Feb 2027', '$30,000', 'Awaiting Sig.'],
                    ].map(([code, inv, prin, mat, out, status], i) => (
                      <div key={i} style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr 1fr 1fr 0.8fr', padding: '12px 16px', borderBottom: '1px solid var(--lp-inv-border-faint)', alignItems: 'center' }}>
                        <span style={{ fontSize: 12, color: 'var(--ring)', fontWeight: 600 }}>{code}</span>
                        <span style={{ fontSize: 12, color: 'var(--lp-inv-text-muted)' }}>{inv}</span>
                        <span style={{ fontSize: 12, color: 'color-mix(in oklch, var(--lp-inv-text) 80%, transparent)', fontWeight: 500 }}>{prin}</span>
                        <span style={{ fontSize: 12, color: 'var(--lp-inv-text-faint)' }}>{mat}</span>
                        <span style={{ fontSize: 12, color: 'color-mix(in oklch, var(--lp-inv-text) 80%, transparent)' }}>{out}</span>
                        <span style={{
                          fontSize: 11, fontWeight: 600, padding: '3px 8px', borderRadius: 99,
                          ...(status === 'Active' ? { background: 'color-mix(in oklch, var(--lp-green) 15%, transparent)', color: 'var(--lp-green)' } :
                            status === 'Overdue' ? { background: 'color-mix(in oklch, var(--lp-red) 15%, transparent)', color: 'var(--lp-red)' } :
                            { background: 'color-mix(in oklch, var(--secondary) 15%, transparent)', color: 'var(--secondary)' })
                        }}>{status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Tasks Tab */}
            <div className={`screenshot-panel ${activeTab === 'tasks' ? 'active' : ''}`}>
              <div className="screen-mockup">
                <div className="screen-titlebar">
                  <div className="titlebar-dot" style={{ background: '#ef4444' }} />
                  <div className="titlebar-dot" style={{ background: '#f59e0b' }} />
                  <div className="titlebar-dot" style={{ background: '#22c55e' }} />
                  <span style={{ fontSize: 11, color: 'var(--lp-inv-text-faint)', marginLeft: 8 }}>RepayIntel — Task Workflow</span>
                </div>
                <div className="screen-content">
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                    {[
                      { col: 'Available', tasks: [
                        { type: 'Repayment', ref: 'LNMV150424', due: 'Due in 3 days', amt: '$10,051' },
                        { type: 'Signature', ref: 'LNQQ200226', due: 'Awaiting since 5 Mar', amt: '$30,000' },
                      ]},
                      { col: 'In Progress', tasks: [
                        { type: 'Repayment', ref: 'LNMT310124', due: 'Proof uploaded', amt: '$441' },
                      ]},
                      { col: 'Completed', tasks: [
                        { type: 'Repayment', ref: 'LNMH090224', due: 'Verified 8 Mar', amt: '$5,615' },
                        { type: 'Repayment', ref: 'LNMA310524', due: 'Verified 7 Mar', amt: '$3,408' },
                      ]},
                    ].map((col, ci) => (
                      <div key={ci}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                          <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--lp-inv-text-faint)', textTransform: 'uppercase', letterSpacing: 0.5 }}>{col.col}</span>
                          <span style={{ fontSize: 10, background: 'color-mix(in oklch, var(--lp-inv-text) 6%, transparent)', color: 'var(--lp-inv-text-faint)', padding: '2px 8px', borderRadius: 99 }}>{col.tasks.length}</span>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {col.tasks.map((t, ti) => (
                            <div key={ti} style={{ background: 'color-mix(in oklch, var(--lp-inv-text) 4%, transparent)', border: '1px solid var(--lp-inv-border)', borderRadius: 10, padding: 12 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                                <span style={{ fontSize: 10, background: 'color-mix(in oklch, var(--primary) 20%, transparent)', color: 'var(--ring)', padding: '2px 7px', borderRadius: 99, fontWeight: 600 }}>{t.type}</span>
                                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--lp-inv-text)' }}>{t.amt}</span>
                              </div>
                              <div style={{ fontSize: 12, fontWeight: 600, color: 'color-mix(in oklch, var(--lp-inv-text) 75%, transparent)', marginBottom: 3 }}>{t.ref}</div>
                              <div style={{ fontSize: 11, color: 'var(--lp-inv-text-faint)' }}>{t.due}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ══ PRICING ══ */}
      <section id="pricing">
        <div className="container">
          <div className="pricing-header reveal">
            <div className="section-tag"><span className="tag tag-light">Pricing</span></div>
            <h2 className="section-title">Simple, transparent pricing</h2>
            <p className="section-sub">Start free on any plan. All plans include a 14-day free trial — no credit card required.</p>
          </div>
          <div className="pricing-grid">
            {/* Starter */}
            <div className="pricing-card reveal reveal-delay-1">
              <div className="pricing-name">Starter</div>
              <div className="pricing-price">Free<small> forever</small></div>
              <p className="pricing-desc">For individuals just getting started managing a small number of private investors.</p>
              <div className="pricing-divider" />
              <ul className="pricing-features">
                <li className="pricing-feat">2 investors</li>
                <li className="pricing-feat">2 active loans</li>
                <li className="pricing-feat">1 staff account</li>
                <li className="pricing-feat">Basic dashboard</li>
                <li className="pricing-feat">Loan agreement workflow</li>
                <li className="pricing-feat muted">Reports &amp; export</li>
                <li className="pricing-feat muted">Multi-currency</li>
                <li className="pricing-feat muted">Audit logs</li>
              </ul>
              <button className="btn-pricing btn-pricing-outline" onClick={() => scrollTo('auth-section')}>Start Free</button>
            </div>

            {/* Pro */}
            <div className="pricing-card featured reveal reveal-delay-2">
              <div className="pricing-popular">Most Popular</div>
              <div className="pricing-name">Pro</div>
              <div className="pricing-price"><sup>$</sup>29<small>/month</small></div>
              <p className="pricing-desc">For growing portfolios that need automation, team collaboration, and reporting.</p>
              <div className="pricing-divider" />
              <ul className="pricing-features">
                <li className="pricing-feat">5 investors</li>
                <li className="pricing-feat">10 active loans</li>
                <li className="pricing-feat">4 staff accounts</li>
                <li className="pricing-feat">Full owner dashboard</li>
                <li className="pricing-feat">Loan agreement workflow</li>
                <li className="pricing-feat">CSV export</li>
                <li className="pricing-feat">Multi-currency</li>
                <li className="pricing-feat muted">Audit logs</li>
              </ul>
              <button className="btn-pricing btn-pricing-solid" onClick={() => scrollTo('auth-section')}>Start Free Trial</button>
            </div>

            {/* Max */}
            <div className="pricing-card reveal reveal-delay-3">
              <div className="pricing-name">Max</div>
              <div className="pricing-price"><sup>$</sup>79<small>/month</small></div>
              <p className="pricing-desc">For established operations that need unlimited scale, full auditability, and investor self-service.</p>
              <div className="pricing-divider" />
              <ul className="pricing-features">
                <li className="pricing-feat">Unlimited investors</li>
                <li className="pricing-feat">Unlimited loans</li>
                <li className="pricing-feat">Unlimited staff</li>
                <li className="pricing-feat">Advanced analytics</li>
                <li className="pricing-feat">CSV + PDF export</li>
                <li className="pricing-feat">Multi-currency</li>
                <li className="pricing-feat">Full audit logs</li>
                <li className="pricing-feat">Field-level permissions</li>
              </ul>
              <button className="btn-pricing btn-pricing-outline" onClick={() => scrollTo('auth-section')}>Start Free Trial</button>
            </div>
          </div>
        </div>
      </section>

      {/* ══ TRUST ══ */}
      <section id="trust">
        <div className="container">
          <div className="trust-header reveal">
            <div className="section-tag"><span className="tag tag-light">Trust &amp; Security</span></div>
            <h2 className="section-title">Your financial data is in safe hands</h2>
            <p className="section-sub">Built with financial-grade security from day one. Your data is never shared, never sold, never compromised.</p>
          </div>
          <div className="trust-grid">
            {[
              ['🔒', 'Encrypted in transit & at rest', 'All data transmitted over TLS 1.3. Sensitive fields — bank accounts, national IDs — encrypted at rest with AES-256.'],
              ['🛡️', 'Tenant-isolated workspaces', 'Your data is completely isolated from every other account on the platform. Cross-tenant access is architecturally impossible.'],
              ['📋', 'Immutable audit trail', 'Every action is permanently logged — who did it, when, from where. Audit logs cannot be altered by anyone.'],
            ].map(([icon, title, desc], i) => (
              <div key={i} className={`trust-card reveal reveal-delay-${i + 1}`}>
                <div className="trust-icon">{icon}</div>
                <h4>{title}</h4>
                <p>{desc}</p>
              </div>
            ))}
          </div>
          <div className="trust-testimonials">
            {[
              { text: '"We used to manage 6 investors across 3 spreadsheets. Now everything is in one place and my staff actually know what to do each week."', name: 'Tendai M.', role: 'Investment Club Manager, Zimbabwe', color: 'var(--primary)', initial: 'T' },
              { text: '"The agreement template feature alone saved me hours. I upload my template once, and RepayIntel handles the rest — merged, sent, tracked."', name: 'Blessing C.', role: 'Private Lender, South Africa', color: 'var(--lp-inv-bg-hover)', initial: 'B' },
              { text: '"The staff permissions are exceptional. My field officers process repayments without ever seeing sensitive investor data. That\'s exactly what I needed."', name: 'Rutendo K.', role: 'Fund Manager, United Kingdom', color: 'var(--lp-green)', initial: 'R' },
            ].map((t, i) => (
              <div key={i} className={`testimonial reveal reveal-delay-${i + 1}`}>
                <div className="testimonial-stars">★★★★★</div>
                <p className="testimonial-text">{t.text}</p>
                <div className="testimonial-author">
                  <div className="testimonial-avatar" style={{ background: t.color }}>{t.initial}</div>
                  <div>
                    <div className="testimonial-name">{t.name}</div>
                    <div className="testimonial-role">{t.role}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ FAQ ══ */}
      <section id="faq">
        <div className="container">
          <div className="faq-inner">
            <div className="faq-sidebar reveal">
              <div className="section-tag" style={{ marginBottom: 16 }}><span className="tag tag-light">FAQ</span></div>
              <h2>Common questions</h2>
              <p style={{ marginTop: 12 }}>Can't find your answer? <a href="#auth-section" style={{ color: 'var(--primary)', textDecoration: 'none', fontWeight: 500 }} onClick={(e) => { e.preventDefault(); scrollTo('auth-section') }}>Get in touch</a> and we'll respond within 24 hours.</p>
            </div>
            <div className="faq-list reveal reveal-delay-2">
              {FAQ_DATA.map(([q, a], i) => (
                <div key={i} className={`faq-item ${openFaq === i ? 'open' : ''}`} onClick={() => setOpenFaq(openFaq === i ? null : i)}>
                  <div className="faq-question">
                    <h4>{q}</h4>
                    <div className="faq-toggle">+</div>
                  </div>
                  <div className="faq-answer">{a}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ══ AUTH SECTION ══ */}
      <section id="auth-section">
        <div className="hero-grid-bg" />
        <div className="auth-glow" />
        <div className="container">
          <div className="auth-inner reveal">
            <div className="section-tag" style={{ marginBottom: 16, justifyContent: 'center' }}><span className="tag tag-dark">Get Started</span></div>
            <h2 className="auth-title">Start managing your loans today</h2>
            <p className="auth-sub">Join private lenders, investment clubs, and fund managers who've replaced their spreadsheets with RepayIntel.</p>
            <div className="auth-card">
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
                  <button className="auth-back-link" onClick={() => { setAuthStep('email'); setOtpValues(['', '', '', '', '', '']) }}>
                    &#8592; Back
                  </button>
                  <p className="auth-otp-desc">
                    Enter the 6-digit code sent to <strong>{authEmail}</strong>
                  </p>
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

      {/* ══ FOOTER ══ */}
      <footer>
        <div className="container">
          <div className="footer-inner">
            <div className="footer-brand">
              <a href="#" className="nav-logo" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>
                <div className="nav-logo-mark">
                  <BrandMark size={28} light={isDark} />
                </div>
                <span className="nav-logo-text">Repay<span className="logo-accent">Intel</span></span>
              </a>
              <p>Intelligent repayment management for private investors, investment clubs, and fund managers worldwide.</p>
            </div>
            <div className="footer-col">
              <h5>Product</h5>
              <ul>
                <li><a href="#features" onClick={(e) => { e.preventDefault(); scrollTo('features') }}>Features</a></li>
                <li><a href="#pricing" onClick={(e) => { e.preventDefault(); scrollTo('pricing') }}>Pricing</a></li>
                <li><a href="#how-it-works" onClick={(e) => { e.preventDefault(); scrollTo('how-it-works') }}>How it Works</a></li>
                <li><a href="#">Changelog</a></li>
              </ul>
            </div>
            <div className="footer-col">
              <h5>Support</h5>
              <ul>
                <li><a href="#">Documentation</a></li>
                <li><a href="#">Contact Us</a></li>
                <li><a href="#faq" onClick={(e) => { e.preventDefault(); scrollTo('faq') }}>FAQ</a></li>
              </ul>
            </div>
            <div className="footer-col">
              <h5>Legal</h5>
              <ul>
                <li><Link to="/terms">Terms of Service</Link></li>
                <li><Link to="/privacy-policy">Privacy Policy</Link></li>
                <li><a href="#">Cookie Policy</a></li>
              </ul>
            </div>
          </div>
          <div className="footer-bottom">
            <p>&copy; 2026 RepayIntel. All rights reserved.</p>
            <div className="footer-bottom-links">
              <Link to="/terms">Terms</Link>
              <Link to="/privacy-policy">Privacy</Link>
              <a href="#">Contact</a>
            </div>
          </div>
        </div>
      </footer>

      {/* Cookie Banner */}
      {cookieVisible && (
        <div className="cookie-banner">
          <p className="cookie-text">We use cookies to improve your experience. See our <Link to="/privacy-policy">Privacy Policy</Link>.</p>
          <button className="btn-cookie btn-cookie-decline" onClick={() => setCookieVisible(false)}>Decline</button>
          <button className="btn-cookie btn-cookie-accept" onClick={() => setCookieVisible(false)}>Accept</button>
        </div>
      )}
    </div>
  )
}
