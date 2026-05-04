import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CheckCircle2, Sparkles } from 'lucide-react'
import { portfoliosApi } from '@/api/portfolios.api'
import { usePortfolioStore } from '@/stores/portfolio.store'
import { getErrorMessage } from '@/lib/api-error'

const CURRENCY_OPTIONS = ['USD', 'ZAR', 'GBP', 'EUR', 'KES', 'ZWG', 'BWP', 'NGN']
const TYPE_OPTIONS = [
  { value: 'BUSINESS', label: 'Business', description: 'A company or business entity' },
  { value: 'INVESTMENT_CLUB', label: 'Investment Club', description: 'A group pooling funds together' },
  { value: 'PERSONAL', label: 'Personal', description: 'Personal lending relationships' },
  { value: 'REAL_ESTATE', label: 'Real Estate', description: 'Property-related loans' },
  { value: 'OTHER', label: 'Other', description: 'Something else' },
]

const STEP_LABELS = ['Details', 'Confirm']
const DRAFT_KEY = 'create-portfolio-draft'

interface Draft {
  name: string
  currency: string
  description: string
  portfolioType: string
}

const EMPTY_DRAFT: Draft = {
  name: '',
  currency: 'USD',
  description: '',
  portfolioType: 'BUSINESS',
}

function loadDraft(): Draft {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY)
    if (!raw) return EMPTY_DRAFT
    const parsed = JSON.parse(raw)
    return { ...EMPTY_DRAFT, ...parsed }
  } catch {
    return EMPTY_DRAFT
  }
}

export default function CreatePortfolioPage() {
  const navigate = useNavigate()
  const fetchPortfolios = usePortfolioStore((s) => s.fetch)
  const setActive = usePortfolioStore((s) => s.setActive)

  // Pull a draft from sessionStorage on mount so refresh / back-button doesn't wipe what
  // the user typed. Cleared on successful submit.
  const initialDraft = loadDraft()
  const [step, setStep] = useState(1)
  const [name, setName] = useState(initialDraft.name)
  const [currency, setCurrency] = useState(initialDraft.currency)
  const [description, setDescription] = useState(initialDraft.description)
  const [portfolioType, setPortfolioType] = useState(initialDraft.portfolioType)

  // Best-effort browser-timezone detection — submitted silently, not surfaced in UI. Falls
  // back to UTC if the browser blocks Intl (rare). The Owner can change timezone later from
  // Portfolio Settings → Localization.
  const detectedTimezone = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    } catch {
      return 'UTC'
    }
  })()

  // Persist draft on every change so a refresh / accidental tab close preserves the work.
  useEffect(() => {
    const draft: Draft = { name, currency, description, portfolioType }
    if (name || description) {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    } else {
      sessionStorage.removeItem(DRAFT_KEY)
    }
  }, [name, currency, description, portfolioType])

  // Move focus to the new step's heading when transitioning. Without this, screen-reader
  // users stay on the Continue button and don't realise the page changed.
  const stepHeadingRef = useRef<HTMLHeadingElement | null>(null)
  useEffect(() => {
    stepHeadingRef.current?.focus()
  }, [step])

  const createMutation = useMutation({
    mutationFn: () => portfoliosApi.create({
      name: name.trim(),
      defaultCurrency: currency,
      portfolioType,
      timezone: detectedTimezone,
      description: description.trim() || undefined,
    }),
    onSuccess: async (response) => {
      const portfolio = response.data.data
      sessionStorage.removeItem(DRAFT_KEY)
      toast.success(`Portfolio "${portfolio.name}" created!`)
      await fetchPortfolios({ force: true })
      setActive(portfolio.id)
      navigate(`/portfolios/${portfolio.id}/dashboard`)
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to create portfolio'))
    },
  })

  const trimmedName = name.trim()
  const canContinue = trimmedName.length > 0

  return (
    <div className="mx-auto max-w-lg py-12 px-4">
      {/* Progress indicator — proper semantics so screen readers can navigate steps. */}
      <ol
        className="mb-8 flex items-center justify-center gap-2"
        aria-label="Create portfolio progress"
      >
        {STEP_LABELS.map((label, i) => {
          const stepNum = i + 1
          const isCurrent = step === stepNum
          const isComplete = step > stepNum
          return (
            <li key={label} className="contents">
              <div
                role="presentation"
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={`Step ${stepNum} of ${STEP_LABELS.length}: ${label}${isCurrent ? ' (current)' : isComplete ? ' (complete)' : ''}`}
                className={`h-2 w-16 rounded-full ${(isCurrent || isComplete) ? 'bg-primary' : 'bg-muted'}`}
              />
            </li>
          )
        })}
      </ol>

      {step === 1 && (
        <div className="space-y-6">
          <div className="text-center">
            <h1
              ref={stepHeadingRef}
              tabIndex={-1}
              className="text-2xl font-bold text-foreground outline-none"
            >
              Create a Portfolio
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Portfolios keep your loans organized. Each portfolio has its own lenders, loans, and team.
            </p>
          </div>

          <div>
            <label htmlFor="name" className="block text-sm font-medium text-foreground">
              Portfolio name
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Restaurant Business"
              maxLength={100}
              required
              autoFocus
              className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground shadow-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-medium text-foreground">
              Description <span className="text-xs font-normal text-muted-foreground">(optional)</span>
            </label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="A short note about what this portfolio is for"
              rows={2}
              maxLength={500}
              className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground shadow-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div>
            <label htmlFor="currency" className="block text-sm font-medium text-foreground">
              Default currency
            </label>
            <select
              id="currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground shadow-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            >
              {CURRENCY_OPTIONS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <fieldset>
            <legend className="block text-sm font-medium text-foreground mb-2">
              What type of portfolio is this?
            </legend>
            <div className="grid gap-2" role="radiogroup" aria-label="Portfolio type">
              {TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={portfolioType === opt.value}
                  onClick={() => setPortfolioType(opt.value)}
                  className={`flex flex-col items-start rounded-md border px-4 py-3 text-left text-sm transition-colors ${
                    portfolioType === opt.value
                      ? 'border-primary bg-primary/5 text-foreground'
                      : 'border-border text-muted-foreground hover:border-primary/50'
                  }`}
                >
                  <span className="font-medium">{opt.label}</span>
                  <span className="text-xs text-muted-foreground">{opt.description}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <button
            onClick={() => setStep(2)}
            disabled={!canContinue}
            className="w-full rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary/90 disabled:opacity-50"
          >
            Continue
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-6">
          <div className="text-center">
            <h1
              ref={stepHeadingRef}
              tabIndex={-1}
              className="text-2xl font-bold text-foreground outline-none"
            >
              Confirm your portfolio
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              You can update these settings anytime.
            </p>
          </div>

          <div className="rounded-lg border border-border bg-card p-6 space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Name</span>
              <span className="font-medium text-foreground">{trimmedName}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Currency</span>
              <span className="font-medium text-foreground">{currency}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Type</span>
              <span className="font-medium text-foreground">
                {TYPE_OPTIONS.find((t) => t.value === portfolioType)?.label}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Timezone</span>
              <span className="font-medium text-foreground">{detectedTimezone}</span>
            </div>
            {description.trim() && (
              <div className="flex justify-between gap-3 text-sm">
                <span className="shrink-0 text-muted-foreground">Description</span>
                <span className="text-right text-foreground">{description.trim()}</span>
              </div>
            )}
          </div>

          {/* "What we set up for you" — surfaces the auto-seeded scaffolding so users
              know they don't need to configure further before creating a loan. */}
          <div className="rounded-lg border border-border bg-muted/30 p-4">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              What we'll set up for you
            </div>
            <ul className="space-y-1.5 text-xs text-muted-foreground">
              <SetupItem>3 starter loan products (compound bullet, simple monthly, simple bullet) — pick one when creating loans</SetupItem>
              <SetupItem>Loan lifecycle stages (Draft / Active / Closed)</SetupItem>
              <SetupItem>Default notification subscriptions (you'll receive task and repayment alerts)</SetupItem>
              <SetupItem>2 starter team roles: <strong>Admin</strong> and <strong>Loan Officer</strong></SetupItem>
            </ul>
            <p className="mt-3 text-[11px] text-muted-foreground">
              Customize anything from <strong>Portfolio Settings</strong> after creation.
            </p>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => setStep(1)}
              className="flex-1 rounded-md border border-border bg-background px-4 py-2.5 text-sm font-medium text-foreground hover:bg-accent"
            >
              Back
            </button>
            <button
              onClick={() => createMutation.mutate()}
              disabled={createMutation.isPending}
              className="flex-1 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary/90 disabled:opacity-50"
            >
              {createMutation.isPending ? 'Creating...' : 'Create Portfolio'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function SetupItem({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-500" aria-hidden="true" />
      <span>{children}</span>
    </li>
  )
}
