import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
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

export default function CreatePortfolioPage() {
  const navigate = useNavigate()
  const fetchPortfolios = usePortfolioStore((s) => s.fetch)
  const setActive = usePortfolioStore((s) => s.setActive)

  const [step, setStep] = useState(1)
  const [name, setName] = useState('')
  const [currency, setCurrency] = useState('USD')
  const [portfolioType, setPortfolioType] = useState('BUSINESS')

  const createMutation = useMutation({
    mutationFn: () => portfoliosApi.create({ name, defaultCurrency: currency, portfolioType }),
    onSuccess: async (response) => {
      const portfolio = response.data.data
      toast.success(`Portfolio "${portfolio.name}" created!`)
      await fetchPortfolios({ force: true })
      setActive(portfolio.id)
      navigate(`/portfolios/${portfolio.id}/dashboard`)
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to create portfolio'))
    },
  })

  return (
    <div className="mx-auto max-w-lg py-12 px-4">
      {/* Progress indicator */}
      <div className="mb-8 flex items-center justify-center gap-2">
        <div className={`h-2 w-16 rounded-full ${step >= 1 ? 'bg-primary' : 'bg-muted'}`} />
        <div className={`h-2 w-16 rounded-full ${step >= 2 ? 'bg-primary' : 'bg-muted'}`} />
      </div>

      {step === 1 && (
        <div className="space-y-6">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-foreground">Create a Portfolio</h1>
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

          <div>
            <label className="block text-sm font-medium text-foreground mb-2">
              What type of portfolio is this?
            </label>
            <div className="grid gap-2">
              {TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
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
          </div>

          <button
            onClick={() => setStep(2)}
            disabled={!name.trim()}
            className="w-full rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary/90 disabled:opacity-50"
          >
            Continue
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-6">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-foreground">Confirm your portfolio</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              You can update these settings anytime.
            </p>
          </div>

          <div className="rounded-lg border border-border bg-card p-6 space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Name</span>
              <span className="font-medium text-foreground">{name}</span>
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
