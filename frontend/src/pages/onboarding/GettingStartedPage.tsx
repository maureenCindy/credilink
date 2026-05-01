import { useState, useEffect } from 'react'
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
import { tenantApi } from '@/api/tenant.api'
import { usePortfolioStore } from '@/stores/portfolio.store'
import { useAuthStore } from '@/stores/auth.store'
import { useCreateLender } from '@/hooks/useLenders'
import { useTenantInfo } from '@/hooks/useTenant'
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

// ── Main Component ──

export default function GettingStartedPage() {
  const nav = useNavigate()
  const user = useAuthStore((s) => s.user)
  const { data: tenant } = useTenantInfo()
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

  // ── Step 1: Portfolio ──
  const [pName, setPName] = useState('')
  const [pCurrency, setPCurrency] = useState('USD')
  const [pTimezone, setPTimezone] = useState('UTC')
  const [pFiscalMonth, setPFiscalMonth] = useState(1)
  const [pDateFormat, setPDateFormat] = useState('DD/MM/YYYY')
  const [pIncomeRatio, setPIncomeRatio] = useState('1.0')
  const [pExpenseRatio, setPExpenseRatio] = useState('0.0')
  const [pType, setPType] = useState('PERSONAL')
  const [pDesc, setPDesc] = useState('')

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

  const { data: notificationEvents = [] } = useQuery({
    queryKey: ['onboarding-notification-events'],
    queryFn: () => apiClient
      .get<{ data: NotificationEventDefinition[] }>('/notification-events')
      .then((r) => r.data.data),
    staleTime: 10 * 60 * 1000,
  })

  useEffect(() => {
    setNotificationChannels(parseNotificationChannels(tenant?.notificationChannel))
  }, [tenant?.notificationChannel])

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
      const { data } = await apiClient.post('/portfolios', {
        name: pName.trim(),
        defaultCurrency: pCurrency,
        timezone: pTimezone,
        fiscalYearStartMonth: pFiscalMonth,
        dateFormat: pDateFormat,
        incomeAllocationRatio: parseFloat(pIncomeRatio),
        expenseAllocationRatio: parseFloat(pExpenseRatio),
        portfolioType: pType,
        description: pDesc.trim() || null,
      })
      const id = data.data.id
      setPortfolioId(id)
      await fetchPortfolios({ force: true })
      setActivePortfolio(id)
      toast.success('Portfolio created!')
      setStep(1)
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to create portfolio.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleSaveBranding() {
    if (!portfolioId) return
    setIsSubmitting(true)
    try {
      await apiClient.put(`/portfolios/${portfolioId}`, {
        name: pName, defaultCurrency: pCurrency, portfolioType: pType,
        brandColor, tagline: tagline.trim() || null,
      })
      toast.success('Branding saved!')
      setStep(2)
    } catch {
      toast.error('Failed to save branding.')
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
    } catch {
      toast.error('Failed to save lifecycle stages.')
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
      const channelsToPersist = Array.from(new Set([...REQUIRED_NOTIFICATION_CHANNELS, ...notificationChannels]))
      await tenantApi.update({ notificationChannel: channelsToPersist.join(',') })

      const existing = await apiClient
        .get<{ data: Array<{ eventType: string }> }>(`/portfolios/${portfolioId}/notification-subscriptions`)
        .then((r) => r.data.data)
        .catch(() => [])
      const existingEvents = new Set(existing.map((subscription) => subscription.eventType))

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
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to save notification settings.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleCreateLender() {
    const valid = await lenderForm.trigger(['firstName', 'surname'])
    if (!valid) return
    const data = lenderForm.getValues()
    // Strip optional sections — will be completed via task later
    delete (data as any).nextOfKin
    delete (data as any).paymentMethods
    setIsSubmitting(true)
    createLender.mutate(data, {
      onSuccess: () => {
        toast.success('Lender added!')
        setStep(6)
        setIsSubmitting(false)
      },
      onError: () => {
        toast.error('Failed to add lender.')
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

        {/* Stepper */}
        <div className="flex items-center justify-center gap-1">
          {STEPS.map((s, i) => {
            const Icon = s.icon
            const isComplete = i < step
            const isActive = i === step
            return (
              <div key={s.id} className="flex items-center">
                <div
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-full border-2 transition-colors',
                    isComplete ? 'border-green-500 bg-green-500 text-white' :
                    isActive ? 'border-primary bg-primary text-primary-foreground' :
                    'border-muted bg-muted text-muted-foreground'
                  )}
                  title={s.label}
                >
                  {isComplete ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-3.5 w-3.5" />}
                </div>
                {i < STEPS.length - 1 && (
                  <div className={cn('mx-1 h-0.5 w-6', i < step ? 'bg-green-500' : 'bg-muted')} />
                )}
              </div>
            )
          })}
        </div>

        {/* Step content */}
        <div className="rounded-lg border border-border bg-card p-6">

          {/* Step 1: Portfolio Details */}
          {step === 0 && (
            <div className="space-y-4">
              <StepHeader title="Create your portfolio" desc="A portfolio groups your loans, lenders, and repayment schedules." />
              <Field label="Portfolio Name" required>
                <input type="text" value={pName} onChange={(e) => setPName(e.target.value)} placeholder="e.g. My Personal Loans" className={INPUT} autoFocus />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Default Currency" required>
                  <select value={pCurrency} onChange={(e) => setPCurrency(e.target.value)} className={INPUT}>
                    {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.symbol} — {c.code} ({c.name})</option>)}
                  </select>
                </Field>
                <Field label="Timezone" required>
                  <select value={pTimezone} onChange={(e) => setPTimezone(e.target.value)} className={INPUT}>
                    {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz.replace(/_/g, ' ')}</option>)}
                  </select>
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Fiscal Year Start">
                  <select value={pFiscalMonth} onChange={(e) => setPFiscalMonth(parseInt(e.target.value))} className={INPUT}>
                    {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                  </select>
                </Field>
                <Field label="Date Format">
                  <select value={pDateFormat} onChange={(e) => setPDateFormat(e.target.value)} className={INPUT}>
                    {DATE_FORMATS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                  </select>
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Portfolio Type">
                  <select value={pType} onChange={(e) => setPType(e.target.value)} className={INPUT}>
                    {PORTFOLIO_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </Field>
                <Field label="Income Budget %" hint="% of income for this portfolio">
                  <input type="number" step="0.01" min="0" max="1" value={pIncomeRatio} onChange={(e) => setPIncomeRatio(e.target.value)} className={INPUT} />
                </Field>
                <Field label="Expense Budget %" hint="% of expenses for this portfolio">
                  <input type="number" step="0.01" min="0" max="1" value={pExpenseRatio} onChange={(e) => setPExpenseRatio(e.target.value)} className={INPUT} />
                </Field>
              </div>
              <Field label="Description" hint="optional">
                <textarea value={pDesc} onChange={(e) => setPDesc(e.target.value)} rows={2} placeholder="Brief description..." className={INPUT} />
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
              <StepHeader title="Branding & Settings" desc="Customize how your portfolio looks. You can change these later." />
              <Field label="Brand Color">
                <div className="mt-2 flex items-center gap-2 flex-wrap">
                  {['#18181b', '#1A4FBB', '#059669', '#7c3aed', '#dc2626', '#d97706', '#0891b2', '#be185d'].map((c) => (
                    <button
                      key={c}
                      type="button"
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
                    type="color"
                    value={brandColor}
                    onChange={(e) => setBrandColor(e.target.value)}
                    title="Pick custom colour"
                    className="h-9 w-9 cursor-pointer rounded-md border-2 border-dashed border-input p-0 bg-transparent"
                  />
                  <span className="ml-2 text-sm font-mono text-muted-foreground">{brandColor}</span>
                </div>
              </Field>
              <Field label="Tagline" hint="optional">
                <input type="text" value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="e.g. Managing my obligations" className={INPUT} />
              </Field>
              <StepActions onNext={handleSaveBranding} onBack={() => setStep(0)} onSkip={() => setStep(2)} onSaveExit={saveAndExit} isSubmitting={isSubmitting} />
            </div>
          )}

          {/* Step 3: Lifecycle Stages */}
          {step === 2 && (
            <div className="space-y-4">
              <StepHeader title="Loan Lifecycle" desc="This is the journey every loan goes through. Toggle optional stages on or off." />
              <div className="space-y-2">
                {LIFECYCLE_STAGES.map((s, i) => {
                  const enabled = stageToggles[s.stage] ?? s.defaultOn
                  return (
                    <div key={s.stage}>
                      {/* Connector line */}
                      {i > 0 && (
                        <div className="flex justify-center py-1">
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
                        )}>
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
                            onClick={() => setStageToggles((prev) => ({ ...prev, [s.stage]: !enabled }))}
                            className={cn(
                              'relative h-5 w-9 shrink-0 rounded-full transition-colors',
                              enabled ? 'bg-primary' : 'bg-muted'
                            )}
                          >
                            <span className={cn(
                              'absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform',
                              enabled ? 'translate-x-4' : 'translate-x-0.5'
                            )} />
                          </button>
                        ) : (
                          <div className="h-5 w-9 shrink-0" />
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
              <StepHeader title="Roles & Members" desc="Configure portfolio roles, then invite or manage the people who should use them." />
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
              <StepHeader title="Notification settings" desc="Choose which channels are available and create a few starter subscriptions for this portfolio." />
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
                  <CheckCircle2 className="h-8 w-8 text-green-600 dark:text-green-400" />
                </div>
              </div>
              <div>
                <h2 className="text-xl font-bold">You're all set!</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Your portfolio is ready. You can now manage your loans, track repayments, and stay on top of your obligations.
                </p>
              </div>
              <button
                onClick={goToDashboard}
                className="inline-flex items-center gap-2 rounded-md bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                Go to Dashboard
                <ArrowRight className="h-4 w-4" />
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

function StepHeader({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="mb-2">
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="text-xs text-muted-foreground">{desc}</p>
    </div>
  )
}

function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs font-medium text-muted-foreground">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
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
