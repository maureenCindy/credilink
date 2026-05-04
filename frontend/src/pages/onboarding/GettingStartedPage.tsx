import { useState, useEffect, useRef, useId } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import {
  FolderPlus, Palette, GitBranch, Shield,
  Users, Landmark, CheckCircle2, ArrowRight, ArrowLeft,
  Loader2, SkipForward, Bell
} from 'lucide-react'
import apiClient from '@/api/client'
import { portfoliosApi } from '@/api/portfolios.api'
import { getErrorMessage } from '@/lib/api-error'
import { usePortfolioStore } from '@/stores/portfolio.store'
import { useAuthStore } from '@/stores/auth.store'
import { useCreateLender } from '@/hooks/useLenders'
import { cn } from '@/lib/utils'
import { CURRENCIES } from '@/lib/currency'
import { TIMEZONES, MONTHS, DATE_FORMATS } from '@/lib/constants'
import { createLenderSchema, type CreateLenderFormData } from '@/schemas/lender.schema'
import { LenderForm } from '@/components/lenders/LenderForm'
import { MembersTab, RolesPermissionsTab } from '@/pages/portfolio-settings/PortfolioSettingsPage'
import CreateLoanPage from '@/pages/loans/CreateLoanPage'

// ── Constants ──

// Uses centralised currency list from currency.ts

const PORTFOLIO_TYPES = [
  { value: 'PERSONAL', label: 'Personal', desc: 'Personal lending relationships' },
  { value: 'BUSINESS', label: 'Business', desc: 'A company or business entity' },
  { value: 'INVESTMENT_CLUB', label: 'Investment Club', desc: 'A group pooling funds' },
  { value: 'REAL_ESTATE', label: 'Real Estate', desc: 'Property-related loans' },
  { value: 'OTHER', label: 'Other', desc: 'Something else' },
]

const LIFECYCLE_STAGES = [
  { stage: 'DRAFT', label: 'Draft', desc: 'Loan is created but not yet submitted', fixed: true, defaultOn: true },
  { stage: 'ACTIVE', label: 'Active', desc: 'Loan is disbursed and repayments are being tracked', fixed: true, defaultOn: true },
  { stage: 'CLOSED', label: 'Closed', desc: 'Loan is fully settled and archived', fixed: true, defaultOn: true },
]

const STEPS = [
  { id: 'portfolio', label: 'Portfolio', icon: FolderPlus, required: true },
  { id: 'branding', label: 'Branding', icon: Palette, required: false },
  { id: 'lifecycle', label: 'Lifecycle', icon: GitBranch, required: false },
  { id: 'team', label: 'Team', icon: Shield, required: false },
  { id: 'notifications', label: 'Notifications', icon: Bell, required: false },
  { id: 'lender', label: 'Lender', icon: Users, required: true },
  { id: 'loan', label: 'Loan', icon: Landmark, required: true },
  { id: 'done', label: 'Done', icon: CheckCircle2, required: false },
]

const NOTIFICATION_CHANNELS = [
  { key: 'email', label: 'Email', required: true },
  { key: 'in_app', label: 'In-app', required: true },
  { key: 'sms', label: 'SMS', required: false },
] as const

const REQUIRED_NOTIFICATION_CHANNELS = NOTIFICATION_CHANNELS.filter((channel) => channel.required).map((channel) => channel.key)

const STARTER_SUBSCRIPTIONS = [
  { eventType: 'LOAN_CREATED', name: 'Loan created alerts' },
  { eventType: 'LOAN_ACTIVATED', name: 'Loan activated alerts' },
  { eventType: 'LOAN_CLOSED', name: 'Loan closed alerts' },
  { eventType: 'REPAYMENT_DUE_SOON', name: 'Repayment due reminders' },
  { eventType: 'REPAYMENT_MISSED', name: 'Missed repayment reminders' },
] as const

type NotificationChannelKey = typeof NOTIFICATION_CHANNELS[number]['key']

interface NotificationEventDefinition {
  eventType: string
  label: string
  category: 'ALERT' | 'REMINDER'
  offsetMode: 'NONE' | 'BEFORE' | 'AFTER'
  defaultOffsetDays?: number | null
}

function parseNotificationChannels(raw?: string | null): NotificationChannelKey[] {
  const legacy = raw === 'both' || raw === 'sms_email'
    ? ['email', 'sms']
    : (raw ?? '').split(',').map((channel) => channel.trim()).filter(Boolean)
  return Array.from(new Set([...REQUIRED_NOTIFICATION_CHANNELS, ...legacy]))
    .filter((channel): channel is NotificationChannelKey => NOTIFICATION_CHANNELS.some((option) => option.key === channel))
}

function toSubscriptionChannel(channel: NotificationChannelKey): 'EMAIL' | 'IN_APP' | 'SMS' {
  if (channel === 'in_app') return 'IN_APP'
  if (channel === 'sms') return 'SMS'
  return 'EMAIL'
}

// ── Draft persistence ──
// Mirrors CreatePortfolioPage's sessionStorage pattern so a refresh / accidental tab close
// does not wipe the multi-step form. Only step 0 (portfolio details) is persisted because
// later steps either require a portfolio to exist (so are server-backed) or are simple
// toggles. Cleared once the portfolio is successfully created.
const DRAFT_KEY = 'getting-started-draft'

interface OnboardingDraft {
  pName: string
  pCurrency: string
  pTimezone: string
  pFiscalMonth: number
  pDateFormat: string
  pIncomeRatio: string
  pExpenseRatio: string
  /** Interest-rate threshold (annual, %). Loans above this show "high cost" in the calculator. */
  pBenchmarkRate: string
  pType: string
  pDesc: string
}

function detectTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

const EMPTY_DRAFT: OnboardingDraft = {
  pName: '',
  pCurrency: 'USD',
  pTimezone: detectTimezone(),
  pFiscalMonth: 1,
  pDateFormat: 'DD/MM/YYYY',
  // Percentage values (0–100). Stored as ratios (0–1) on the backend; we divide by 100
  // at submit time. Default 100% income / 0% expense matches `Portfolio.kt` defaults.
  pIncomeRatio: '100',
  pExpenseRatio: '0',
  // Empty by default — most customers don't have a benchmark in mind on day one. They
  // can set it later from Portfolio Settings → Budget Allocation when they have data
  // to compare against. The calculator falls back to a sensible default verdict
  // threshold when none is set.
  pBenchmarkRate: '',
  pType: 'PERSONAL',
  pDesc: '',
}

function loadDraft(): OnboardingDraft {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY)
    if (!raw) return EMPTY_DRAFT
    const parsed = JSON.parse(raw)
    return { ...EMPTY_DRAFT, ...parsed }
  } catch {
    return EMPTY_DRAFT
  }
}

// ── Main Component ──

export default function GettingStartedPage() {
  const nav = useNavigate()
  const user = useAuthStore((s) => s.user)
  const fetchPortfolios = usePortfolioStore((s) => s.fetch)
  const setActivePortfolio = usePortfolioStore((s) => s.setActive)

  const portfolios = usePortfolioStore((s) => s.portfolios)
  const activePortfolioId = usePortfolioStore((s) => s.activePortfolioId)

  // When user already has portfolios, this is a "create new" flow — always start at step 0.
  // Only auto-advance when resuming first-time onboarding (no portfolios yet).
  const isNewPortfolioFlow = portfolios.length > 0
  const existingPortfolioId = isNewPortfolioFlow ? null : (activePortfolioId || (portfolios[0]?.id ?? null))

  // Check if lenders exist for the portfolio (only for resume flow)
  const { data: lendersData } = useQuery({
    queryKey: ['onboarding-lenders', existingPortfolioId],
    queryFn: () => apiClient.get('/lenders', { params: { page: 0, size: 1 } }).then((r) => r.data),
    enabled: !!existingPortfolioId,
  })
  const hasLenders = (lendersData?.data?.length ?? 0) > 0

  // Check if loans exist (only for resume flow)
  const { data: loansData } = useQuery({
    queryKey: ['onboarding-loans', existingPortfolioId],
    queryFn: () => apiClient.get('/loans', { params: { page: 0, size: 1 } }).then((r) => r.data),
    enabled: !!existingPortfolioId,
  })
  const hasLoans = (loansData?.data?.length ?? 0) > 0

  // Compute starting step from backend state (resume flow only)
  const hasPortfolio = !!existingPortfolioId
  const derivedStep = !hasPortfolio ? 0 : !hasLenders ? 5 : !hasLoans ? 6 : 7

  const [step, setStep] = useState(0)
  const [portfolioId, setPortfolioId] = useState<string | null>(existingPortfolioId)

  // Sync step from derived state once data loads (resume flow only)
  // Never auto-advance if no portfolios exist
  useEffect(() => {
    if (portfolios.length === 0) return
    if (!isNewPortfolioFlow && derivedStep > step) setStep(derivedStep)
  }, [derivedStep, portfolios.length])
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Move focus to the new step's heading when the step changes. Without this, screen-reader
  // and keyboard-only users stay on the previous "Continue" button and don't realise the
  // page advanced. Mirrors the pattern in CreatePortfolioPage.
  const stepHeadingRef = useRef<HTMLHeadingElement | null>(null)
  useEffect(() => {
    stepHeadingRef.current?.focus()
  }, [step])

  // ── Step 1: Portfolio (state seeded from sessionStorage draft) ──
  const initialDraft = loadDraft()
  const [pName, setPName] = useState(initialDraft.pName)
  const [pCurrency, setPCurrency] = useState(initialDraft.pCurrency)
  const [pTimezone, setPTimezone] = useState(initialDraft.pTimezone)
  const [pFiscalMonth, setPFiscalMonth] = useState(initialDraft.pFiscalMonth)
  const [pDateFormat, setPDateFormat] = useState(initialDraft.pDateFormat)
  const [pIncomeRatio, setPIncomeRatio] = useState(initialDraft.pIncomeRatio)
  const [pExpenseRatio, setPExpenseRatio] = useState(initialDraft.pExpenseRatio)
  const [pBenchmarkRate, setPBenchmarkRate] = useState(initialDraft.pBenchmarkRate)
  const [pType, setPType] = useState(initialDraft.pType)
  const [pDesc, setPDesc] = useState(initialDraft.pDesc)

  // Persist step 0 draft on every change so refresh / accidental close preserves the work.
  // Only persist while portfolio doesn't exist yet — once we have a portfolioId, all later
  // step state is server-backed and a draft would just go stale.
  useEffect(() => {
    if (portfolioId) return
    const draft: OnboardingDraft = {
      pName, pCurrency, pTimezone, pFiscalMonth, pDateFormat,
      pIncomeRatio, pExpenseRatio, pBenchmarkRate, pType, pDesc,
    }
    if (pName || pDesc) {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    } else {
      sessionStorage.removeItem(DRAFT_KEY)
    }
  }, [portfolioId, pName, pCurrency, pTimezone, pFiscalMonth, pDateFormat, pIncomeRatio, pExpenseRatio, pBenchmarkRate, pType, pDesc])

  // ── Step 2: Branding ──
  const [brandColor, setBrandColor] = useState('#18181b')
  const [tagline, setTagline] = useState('')

  // ── Step 3: Lifecycle ──
  const [stageToggles, setStageToggles] = useState<Record<string, boolean>>(
    Object.fromEntries(LIFECYCLE_STAGES.map((s) => [s.stage, s.defaultOn]))
  )

  // ── Step 5: Notifications ──
  const [notificationChannels, setNotificationChannels] = useState<NotificationChannelKey[]>(() => parseNotificationChannels())
  const [starterSubscriptions, setStarterSubscriptions] = useState<string[]>(STARTER_SUBSCRIPTIONS.map((item) => item.eventType))

  // Stable id prefix so each form field gets a unique <label htmlFor> + <input id> pair
  // without colliding when the page is rendered alongside other components.
  const fieldId = useId()
  const id = (suffix: string) => `${fieldId}-${suffix}`

  const { data: notificationEvents = [] } = useQuery({
    queryKey: ['onboarding-notification-events'],
    queryFn: () => apiClient
      .get<{ data: NotificationEventDefinition[] }>('/notification-events')
      .then((r) => r.data.data),
    staleTime: 10 * 60 * 1000,
  })

  // Initial channel selection is just the parsed default — was previously seeded from
  // tenant.notificationChannel, but that field was removed when the tenant Advanced Settings
  // tab was dropped (channel selection is portfolio-scoped via notification_subscriptions
  // now, not a tenant-wide column).

  // ── Step 7: Lender (profile only — payment methods & next of kin added later via task) ──
  const createLender = useCreateLender()
  const lenderForm = useForm<CreateLenderFormData>({
    resolver: zodResolver(createLenderSchema),
    defaultValues: {
      lenderType: 'INDIVIDUAL',
    },
  })


  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  // ── Handlers ──

  async function handleCreatePortfolio() {
    setIsSubmitting(true)
    try {
      // Form collects percentages (0–100); backend stores as ratios (0–1). Divide here
       // so a user typing "50" gets persisted as 0.5, not 50.0. Without this, the value
       // round-trips at 100x and the settings card displays "5000%".
      const incomePct = parseFloat(pIncomeRatio)
      const expensePct = parseFloat(pExpenseRatio)
      const benchmark = parseFloat(pBenchmarkRate)
      const res = await portfoliosApi.create({
        name: pName.trim(),
        defaultCurrency: pCurrency,
        timezone: pTimezone,
        fiscalYearStartMonth: pFiscalMonth,
        dateFormat: pDateFormat,
        incomeAllocationRatio: Number.isFinite(incomePct) ? incomePct / 100 : 1.0,
        expenseAllocationRatio: Number.isFinite(expensePct) ? expensePct / 100 : 0.0,
        // Benchmark is a percentage (e.g. 12 = 12% PA). Sent as-is to the backend, which
        // stores it as a decimal in the same units. Omitted when blank — Owner can set
        // it later from Portfolio Settings → Budget Allocation.
        benchmarkRate: pBenchmarkRate.trim() && Number.isFinite(benchmark) ? benchmark : undefined,
        portfolioType: pType,
        description: pDesc.trim() || undefined,
      })
      const id = res.data.data.id
      setPortfolioId(id)
      sessionStorage.removeItem(DRAFT_KEY)
      await fetchPortfolios({ force: true })
      setActivePortfolio(id)
      toast.success('Portfolio created!')
      setStep(1)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create portfolio.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleSaveBranding() {
    if (!portfolioId) return
    setIsSubmitting(true)
    try {
      // Use the dedicated branding endpoint — Portfolio entity stores brandColor only;
      // tagline lives on Tenant and the portfolio update payload does not accept it, so
      // the tagline input is captured locally but not persisted server-side here. (The
      // older PUT /portfolios/:id call silently dropped tagline anyway.)
      await portfoliosApi.updateBranding(portfolioId, { brandColor })
      toast.success('Branding saved!')
      setStep(2)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save branding.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleSaveLifecycle() {
    if (!portfolioId) return
    setIsSubmitting(true)
    try {
      const toggleable = LIFECYCLE_STAGES.filter((s) => !s.fixed)
      for (const s of toggleable) {
        await apiClient.patch(`/portfolios/${portfolioId}/lifecycle-stages/${s.stage}`, {
          isEnabled: stageToggles[s.stage] ?? s.defaultOn,
        })
      }
      toast.success('Lifecycle stages saved!')
      setStep(3)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save lifecycle stages.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleSaveNotifications() {
    if (!portfolioId || !user?.id) {
      setStep(5)
      return
    }

    setIsSubmitting(true)
    try {
      // Channel selection used to write a comma-joined list to tenant.notificationChannel.
      // That column was removed; per-subscription channels are persisted directly on
      // notification_subscriptions rows below.

      const existing = await apiClient
        .get<{ data: Array<{ eventType: string }> }>(`/portfolios/${portfolioId}/notification-subscriptions`)
        .then((r) => r.data.data)
        .catch(() => [])
      const existingEvents = new Set(existing.map((subscription) => subscription.eventType))

      // The previous flow merged the user-selected channels with REQUIRED_NOTIFICATION_CHANNELS
      // before persisting; with the tenant-level field gone we apply the same merge inline.
      const channelsToPersist = Array.from(new Set([...REQUIRED_NOTIFICATION_CHANNELS, ...notificationChannels]))
      const subscriptionChannels = channelsToPersist.map(toSubscriptionChannel)
      for (const template of STARTER_SUBSCRIPTIONS.filter((item) => starterSubscriptions.includes(item.eventType))) {
        if (existingEvents.has(template.eventType)) continue
        const definition = notificationEvents.find((event) => event.eventType === template.eventType)
        await apiClient.post(`/portfolios/${portfolioId}/notification-subscriptions`, {
          name: template.name,
          eventType: template.eventType,
          channels: subscriptionChannels,
          recipients: [{ subscriberType: 'USER', subscriberId: user.id }],
          conditions: definition && definition.offsetMode !== 'NONE'
            ? { offsetDays: definition.defaultOffsetDays ?? 1 }
            : null,
        })
      }

      toast.success('Notification settings saved')
      setStep(5)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save notification settings.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleCreateLender() {
    const valid = await lenderForm.trigger(['firstName', 'surname'])
    if (!valid) return
    // Strip optional sections — they're completed via task later. Pull only the fields the
    // mutation needs, so the destructure does the type narrowing without `as any` casts.
    const { nextOfKin: _nok, paymentMethods: _pm, ...data } = lenderForm.getValues()
    void _nok; void _pm
    setIsSubmitting(true)
    createLender.mutate(data, {
      onSuccess: () => {
        toast.success('Lender added!')
        setStep(6)
        setIsSubmitting(false)
      },
      onError: (err) => {
        toast.error(getErrorMessage(err, 'Failed to add lender.'))
        setIsSubmitting(false)
      },
    })
  }

  function saveAndExit() {
    // Step is already persisted — just navigate away. Next visit resumes here.
    toast.info('Progress saved. You can continue setup anytime from the dashboard.')
    nav('/dashboard')
  }

  function goToDashboard() {
    const currentPortfolios = usePortfolioStore.getState().portfolios
    if (currentPortfolios.length === 0) {
      // No portfolio exists — reset to step 0 instead of navigating
      setStep(0)
      return
    }
    usePortfolioStore.getState().setOnboardingComplete(true)
    nav('/dashboard')
  }

  // ── Render ──

  return (
    <div className="min-h-[80vh] p-6">
      <div className="space-y-6">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight">{step === 0 ? `${greeting}, ${user?.firstName || 'there'}` : 'Set up your portfolio'}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {step === 0 ? 'Let\'s set up your workspace in a few steps.' : `Step ${step + 1} of ${STEPS.length}`}
          </p>
        </div>

        {/* Stepper — semantic <ol> with aria-current so screen readers announce step state.
            Each indicator gets an aria-label spelling out the step number, total, label, and
            completion state, since icons and colour alone are not perceivable. */}
        <ol
          className="flex items-center justify-center gap-1"
          aria-label="Onboarding progress"
        >
          {STEPS.map((s, i) => {
            const Icon = s.icon
            const isComplete = i < step
            const isActive = i === step
            const stateLabel = isActive ? ' (current)' : isComplete ? ' (complete)' : ''
            return (
              <li key={s.id} className="flex items-center">
                <div
                  aria-current={isActive ? 'step' : undefined}
                  aria-label={`Step ${i + 1} of ${STEPS.length}: ${s.label}${stateLabel}`}
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-full border-2 transition-colors',
                    isComplete ? 'border-green-500 bg-green-500 text-white' :
                    isActive ? 'border-primary bg-primary text-primary-foreground' :
                    'border-muted bg-muted text-muted-foreground'
                  )}
                >
                  {isComplete
                    ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    : <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
                </div>
                {i < STEPS.length - 1 && (
                  <div
                    aria-hidden="true"
                    className={cn('mx-1 h-0.5 w-6', i < step ? 'bg-green-500' : 'bg-muted')}
                  />
                )}
              </li>
            )
          })}
        </ol>

        {/* Step content */}
        <div className="rounded-lg border border-border bg-card p-6">

          {/* Step 1: Portfolio Details */}
          {step === 0 && (
            <div className="space-y-4">
              <StepHeader
                title="Create your portfolio"
                desc="A portfolio groups your loans, lenders, and repayment schedules."
                headingRef={stepHeadingRef}
              />
              <Field label="Portfolio Name" required htmlFor={id('p-name')}>
                <input id={id('p-name')} type="text" value={pName} onChange={(e) => setPName(e.target.value)} placeholder="e.g. My Personal Loans" className={INPUT} autoFocus />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Default Currency" required htmlFor={id('p-currency')}>
                  <select id={id('p-currency')} value={pCurrency} onChange={(e) => setPCurrency(e.target.value)} className={INPUT}>
                    {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.symbol} — {c.code} ({c.name})</option>)}
                  </select>
                </Field>
                <Field label="Timezone" required htmlFor={id('p-timezone')}>
                  <select id={id('p-timezone')} value={pTimezone} onChange={(e) => setPTimezone(e.target.value)} className={INPUT}>
                    {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz.replace(/_/g, ' ')}</option>)}
                  </select>
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Fiscal Year Start" htmlFor={id('p-fiscal')}>
                  <select id={id('p-fiscal')} value={pFiscalMonth} onChange={(e) => setPFiscalMonth(parseInt(e.target.value))} className={INPUT}>
                    {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                  </select>
                </Field>
                <Field label="Date Format" htmlFor={id('p-date')}>
                  <select id={id('p-date')} value={pDateFormat} onChange={(e) => setPDateFormat(e.target.value)} className={INPUT}>
                    {DATE_FORMATS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                  </select>
                </Field>
              </div>
              <Field label="Portfolio Type" htmlFor={id('p-type')}>
                <select id={id('p-type')} value={pType} onChange={(e) => setPType(e.target.value)} className={INPUT}>
                  {PORTFOLIO_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </Field>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Income Budget %" hint="% of your income going to this portfolio (0–100)" htmlFor={id('p-income')}>
                  <input id={id('p-income')} type="number" step="1" min="0" max="100" value={pIncomeRatio} onChange={(e) => setPIncomeRatio(e.target.value)} className={INPUT} />
                </Field>
                <Field label="Expense Budget %" hint="% of your expenses for this portfolio (0–100)" htmlFor={id('p-expense')}>
                  <input id={id('p-expense')} type="number" step="1" min="0" max="100" value={pExpenseRatio} onChange={(e) => setPExpenseRatio(e.target.value)} className={INPUT} />
                </Field>
                <Field
                  label="Benchmark Rate %"
                  hint="Optional. Annual rate above which loans are flagged 'high cost'."
                  htmlFor={id('p-benchmark')}
                >
                  <input
                    id={id('p-benchmark')}
                    type="number"
                    step="0.1"
                    min="0"
                    max="200"
                    placeholder="e.g. 12"
                    value={pBenchmarkRate}
                    onChange={(e) => setPBenchmarkRate(e.target.value)}
                    className={INPUT}
                  />
                </Field>
              </div>
              <Field label="Description" hint="optional" htmlFor={id('p-desc')}>
                <textarea id={id('p-desc')} value={pDesc} onChange={(e) => setPDesc(e.target.value)} rows={2} placeholder="Brief description..." className={INPUT} />
              </Field>
              <StepActions
                onNext={handleCreatePortfolio}
                nextLabel="Create Portfolio"
                nextDisabled={!pName.trim()}
                isSubmitting={isSubmitting}
              />
            </div>
          )}

          {/* Step 2: Branding */}
          {step === 1 && (
            <div className="space-y-4">
              <StepHeader
                title="Branding & Settings"
                desc="Customize how your portfolio looks. You can change these later."
                headingRef={stepHeadingRef}
              />
              <Field label="Brand Color">
                <div
                  className="mt-2 flex items-center gap-2 flex-wrap"
                  role="radiogroup"
                  aria-label="Brand color"
                >
                  {['#18181b', '#1A4FBB', '#059669', '#7c3aed', '#dc2626', '#d97706', '#0891b2', '#be185d'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      role="radio"
                      aria-checked={brandColor === c}
                      aria-label={`Brand color ${c}`}
                      onClick={() => setBrandColor(c)}
                      className="h-9 w-9 rounded-md border-2 transition-all"
                      style={{
                        backgroundColor: c,
                        borderColor: brandColor === c ? 'var(--primary)' : 'var(--border)',
                        outline: brandColor === c ? '2px solid var(--primary)' : 'none',
                        outlineOffset: 2,
                      }}
                    />
                  ))}
                  <input
                    id={id('brand-color-picker')}
                    type="color"
                    value={brandColor}
                    onChange={(e) => setBrandColor(e.target.value)}
                    title="Pick custom colour"
                    aria-label="Pick a custom brand color"
                    className="h-9 w-9 cursor-pointer rounded-md border-2 border-dashed border-input p-0 bg-transparent"
                  />
                  <span className="ml-2 text-sm font-mono text-muted-foreground" aria-live="polite">{brandColor}</span>
                </div>
              </Field>
              <Field label="Tagline" hint="optional" htmlFor={id('tagline')}>
                <input id={id('tagline')} type="text" value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="e.g. Managing my obligations" className={INPUT} />
              </Field>
              <StepActions onNext={handleSaveBranding} onBack={() => setStep(0)} onSkip={() => setStep(2)} onSaveExit={saveAndExit} isSubmitting={isSubmitting} />
            </div>
          )}

          {/* Step 3: Lifecycle Stages */}
          {step === 2 && (
            <div className="space-y-4">
              <StepHeader
                title="Loan Lifecycle"
                desc="This is the journey every loan goes through. Toggle optional stages on or off."
                headingRef={stepHeadingRef}
              />
              <div className="space-y-2">
                {LIFECYCLE_STAGES.map((s, i) => {
                  const enabled = stageToggles[s.stage] ?? s.defaultOn
                  return (
                    <div key={s.stage}>
                      {/* Connector line */}
                      {i > 0 && (
                        <div className="flex justify-center py-1" aria-hidden="true">
                          <div className={cn('h-4 w-0.5', enabled ? 'bg-primary' : 'bg-muted')} />
                        </div>
                      )}
                      <div
                        className={cn(
                          'flex items-center gap-3 rounded-lg border p-3 transition-colors',
                          s.fixed ? 'border-border bg-muted/30' : enabled ? 'border-primary/30 bg-primary/5' : 'border-border opacity-50'
                        )}
                      >
                        {/* Step number */}
                        <div className={cn(
                          'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                          enabled ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                        )}
                          aria-hidden="true"
                        >
                          {i + 1}
                        </div>
                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium">{s.label}</p>
                            {s.fixed && <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">Required</span>}
                          </div>
                          <p className="text-xs text-muted-foreground">{s.desc}</p>
                        </div>
                        {/* Toggle */}
                        {!s.fixed ? (
                          <button
                            type="button"
                            role="switch"
                            aria-checked={enabled}
                            aria-label={`${enabled ? 'Disable' : 'Enable'} ${s.label} stage`}
                            onClick={() => setStageToggles((prev) => ({ ...prev, [s.stage]: !enabled }))}
                            className={cn(
                              'relative h-5 w-9 shrink-0 rounded-full transition-colors',
                              enabled ? 'bg-primary' : 'bg-muted'
                            )}
                          >
                            <span
                              aria-hidden="true"
                              className={cn(
                                'absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform',
                                enabled ? 'translate-x-4' : 'translate-x-0.5'
                              )}
                            />
                          </button>
                        ) : (
                          <div className="h-5 w-9 shrink-0" aria-hidden="true" />
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
              <StepActions onNext={handleSaveLifecycle} onBack={() => setStep(1)} onSkip={() => setStep(3)} onSaveExit={saveAndExit} isSubmitting={isSubmitting} />
            </div>
          )}

          {/* Step 4: Team Setup */}
          {step === 3 && (
            <div className="space-y-6">
              <StepHeader
                title="Roles & Members"
                desc="Configure portfolio roles, then invite or manage the people who should use them."
                headingRef={stepHeadingRef}
              />
              {portfolioId && (
                <>
                  <RolesPermissionsTab portfolioId={portfolioId} />
                  <div className="border-t pt-6">
                    <MembersTab portfolioId={portfolioId} />
                  </div>
                </>
              )}
              <StepActions onNext={() => setStep(4)} onBack={() => setStep(2)} onSaveExit={saveAndExit} nextLabel="Continue to Notifications" />
            </div>
          )}

          {/* Step 5: Notification Settings */}
          {step === 4 && (
            <div className="space-y-4">
              <StepHeader
                title="Notification settings"
                desc="Choose which channels are available and create a few starter subscriptions for this portfolio."
                headingRef={stepHeadingRef}
              />
              <div className="rounded-lg border bg-muted/20 p-4">
                <p className="text-sm font-medium">Available channels</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  These channels feed the Subscriptions editor later. Email and in-app are always available; SMS can be enabled when your team is ready to use it.
                </p>
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  {NOTIFICATION_CHANNELS.map((channel) => {
                    const checked = notificationChannels.includes(channel.key)
                    return (
                      <label
                        key={channel.key}
                        className={cn(
                          'flex items-center justify-between rounded-md border bg-background px-3 py-2 text-sm',
                          checked && 'border-primary/40 bg-primary/5'
                        )}
                      >
                        <span>{channel.label}</span>
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={channel.required}
                          onChange={() => {
                            if (channel.required) return
                            setNotificationChannels((current) =>
                              current.includes(channel.key)
                                ? current.filter((item) => item !== channel.key)
                                : [...current, channel.key]
                            )
                          }}
                          className="h-4 w-4 rounded border-input"
                        />
                      </label>
                    )
                  })}
                </div>
              </div>

              <div className="rounded-lg border bg-muted/20 p-4">
                <p className="text-sm font-medium">Starter subscriptions</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  These route common alerts and reminders to you as the owner. You can edit recipients, roles, offsets, and channels later in Portfolio Settings.
                </p>
                <div className="mt-3 space-y-2">
                  {STARTER_SUBSCRIPTIONS.map((template) => {
                    const definition = notificationEvents.find((event) => event.eventType === template.eventType)
                    return (
                      <label key={template.eventType} className="flex items-start gap-3 rounded-md border bg-background px-3 py-2">
                        <input
                          type="checkbox"
                          checked={starterSubscriptions.includes(template.eventType)}
                          onChange={() => setStarterSubscriptions((current) =>
                            current.includes(template.eventType)
                              ? current.filter((item) => item !== template.eventType)
                              : [...current, template.eventType]
                          )}
                          className="mt-0.5 h-4 w-4 rounded border-input"
                        />
                        <span>
                          <span className="block text-sm font-medium">{definition?.label ?? template.name}</span>
                          <span className="text-xs text-muted-foreground">
                            {definition?.category === 'REMINDER'
                              ? `Reminder${definition.defaultOffsetDays != null ? `, default ${definition.defaultOffsetDays} day${definition.defaultOffsetDays === 1 ? '' : 's'}` : ''}`
                              : 'Immediate alert'}
                          </span>
                        </span>
                      </label>
                    )
                  })}
                </div>
              </div>

              <StepActions
                onNext={handleSaveNotifications}
                onBack={() => setStep(3)}
                onSkip={() => setStep(5)}
                onSaveExit={saveAndExit}
                nextLabel="Save Notifications & Continue"
                isSubmitting={isSubmitting}
              />
            </div>
          )}

          {/* Step 6: Add Lender (profile only — payment methods & next of kin via task later) */}
          {step === 5 && (
            <div className="space-y-4">
              <StepHeader
                title="Add your first lender"
                desc="Enter the lender's details — the person or institution who gave you the loan. You can add payment methods and next of kin later."
                headingRef={stepHeadingRef}
              />
              <LenderForm register={lenderForm.register} errors={lenderForm.formState.errors} watch={lenderForm.watch} setValue={lenderForm.setValue} />
              <StepActions
                onNext={handleCreateLender}
                onBack={() => setStep(4)}
                onSaveExit={saveAndExit}
                nextLabel="Add Lender & Continue"
                isSubmitting={isSubmitting}
              />
            </div>
          )}

          {/* Step 7: Create Loan */}
          {step === 6 && (
            <div className="space-y-4">
              <CreateLoanPage onComplete={() => {
                setStep(7)
                usePortfolioStore.getState().setOnboardingComplete(true)
              }} />
            </div>
          )}

          {/* Step 8: Done */}
          {step === 7 && (
            <div className="space-y-6 text-center py-6">
              <div className="flex justify-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-100 dark:bg-green-950">
                  <CheckCircle2 className="h-8 w-8 text-green-600 dark:text-green-400" aria-hidden="true" />
                </div>
              </div>
              <div>
                <h2
                  ref={stepHeadingRef}
                  tabIndex={-1}
                  className="text-xl font-bold outline-none"
                >
                  You're all set!
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Your portfolio is ready. You can now manage your loans, track repayments, and stay on top of your obligations.
                </p>
              </div>
              <button
                onClick={goToDashboard}
                className="inline-flex items-center gap-2 rounded-md bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                Go to Dashboard
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Shared Sub-components ──

const INPUT = 'mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring'

function StepHeader({
  title,
  desc,
  headingRef,
}: {
  title: string
  desc: string
  headingRef?: React.Ref<HTMLHeadingElement>
}) {
  return (
    <div className="mb-2">
      {/* tabIndex=-1 lets us programmatically focus the heading on step transitions
          without making it a tab stop. outline-none keeps the visible focus ring off
          when focused via JS — keyboard users still see focus on real interactives. */}
      <h2
        ref={headingRef}
        tabIndex={-1}
        className="text-base font-semibold outline-none"
      >
        {title}
      </h2>
      <p className="text-xs text-muted-foreground">{desc}</p>
    </div>
  )
}

function Field({
  label,
  hint,
  required,
  htmlFor,
  children,
}: {
  label: string
  hint?: string
  required?: boolean
  htmlFor?: string
  children: React.ReactNode
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="text-xs font-medium text-muted-foreground">
        {label}
        {required && <span className="text-red-500 ml-0.5" aria-hidden="true">*</span>}
        {required && <span className="sr-only"> required</span>}
        {hint && <span className="ml-1 text-muted-foreground/50">({hint})</span>}
      </label>
      {children}
    </div>
  )
}

function StepActions({ onNext, onBack, onSkip, onSaveExit, nextLabel, nextDisabled, isSubmitting }: {
  onNext: () => void
  onBack?: () => void
  onSkip?: () => void
  onSaveExit?: () => void
  nextLabel?: string
  nextDisabled?: boolean
  isSubmitting?: boolean
}) {
  return (
    <div className="flex items-center justify-between pt-4 border-t border-border">
      <div className="flex items-center gap-3">
        {onBack && (
          <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </button>
        )}
      </div>
      <div className="flex items-center gap-3">
        {onSaveExit && (
          <button
            onClick={onSaveExit}
            disabled={isSubmitting}
            className="flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors disabled:opacity-50"
          >
            Save & Exit
          </button>
        )}
        {onSkip && (
          <button onClick={onSkip} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <SkipForward className="h-3.5 w-3.5" /> Skip
          </button>
        )}
        <button
          onClick={onNext}
          disabled={nextDisabled || isSubmitting}
          className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
          {nextLabel || 'Save & Continue'}
        </button>
      </div>
    </div>
  )
}
