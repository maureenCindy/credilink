import { useActivePortfolio } from '@/stores/portfolio.store'
import { Calendar, Globe, CalendarRange } from 'lucide-react'
import { CURRENCIES } from '@/lib/currency'
import { MONTHS } from '@/lib/constants'
export function PreferencesTab() {
  const portfolio = useActivePortfolio()
  const currencyMeta = CURRENCIES.find((c) => c.code === (portfolio?.defaultCurrency ?? 'USD'))

  return (
    <div className="rounded-lg border bg-card p-6">
      <h3 className="text-sm font-semibold">Currency</h3>
      <p className="mt-1 mb-2 text-xs text-muted-foreground">Set during portfolio creation. Cannot be changed.</p>
      <hr className="mb-3 border-border" />
      <span className="inline-flex items-center gap-1.5 rounded-md border bg-muted/50 px-3 py-1.5 text-sm font-medium">
        <span className="text-muted-foreground">{currencyMeta?.symbol ?? portfolio?.defaultCurrency}</span>
        {portfolio?.defaultCurrency ?? 'USD'} — {currencyMeta?.name ?? 'Unknown'}
      </span>

      <h3 className="mt-6 text-sm font-semibold">Timezone</h3>
      <p className="mt-1 mb-2 text-xs text-muted-foreground">Set during portfolio creation. Cannot be changed.</p>
      <hr className="mb-3 border-border" />
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted">
          <Globe className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="min-w-0">
          <p className="mt-0.5 text-sm font-medium">{portfolio?.timezone?.replace(/_/g, ' ') ?? 'UTC'}</p>
        </div>
      </div>

      <h3 className="mt-6 text-sm font-semibold">Fiscal Year Start</h3>
      <p className="mt-1 mb-2 text-xs text-muted-foreground">Set during portfolio creation. Cannot be changed.</p>
      <hr className="mb-3 border-border" />
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted">
          <CalendarRange className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="min-w-0">
          <p className="mt-0.5 text-sm font-medium">{MONTHS[(portfolio?.fiscalYearStartMonth ?? 1) - 1]}</p>
        </div>
      </div>

      <h3 className="mt-6 text-sm font-semibold">Date Display</h3>
      <p className="mt-1 mb-2 text-xs text-muted-foreground">Set during portfolio creation. Cannot be changed.</p>
      <hr className="mb-3 border-border" />
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted">
          <Calendar className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="min-w-0">
          <p className="mt-0.5 text-sm font-medium">{portfolio?.dateFormat ?? 'DD/MM/YYYY'}</p>
        </div>
      </div>
    </div>
  )
}
