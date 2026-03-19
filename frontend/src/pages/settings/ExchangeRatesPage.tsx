import { useState } from 'react'
import { useExchangeRates, useCurrencyLimits, useCreateExchangeRate } from '@/hooks/useExchangeRates'
import { Plus, ArrowRightLeft } from 'lucide-react'
import { EXCHANGE_CURRENCIES as CURRENCIES } from '@/lib/constants'

export default function ExchangeRatesPage() {
  const [page, setPage] = useState(0)
  const [showForm, setShowForm] = useState(false)

  const { data, isLoading } = useExchangeRates({ page, size: 20 })
  const { data: limitsData } = useCurrencyLimits()
  const createRate = useCreateExchangeRate()

  const rates = data?.data ?? []
  const pagination = data?.pagination
  const limits = limitsData?.data

  const [form, setForm] = useState({
    fromCurrency: '',
    toCurrency: '',
    rate: '',
    source: '',
    effectiveDate: new Date().toISOString().split('T')[0],
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    createRate.mutate(
      {
        fromCurrency: form.fromCurrency,
        toCurrency: form.toCurrency,
        rate: parseFloat(form.rate),
        source: form.source || undefined,
        effectiveDate: form.effectiveDate,
      },
      {
        onSuccess: () => {
          setShowForm(false)
          setForm({ fromCurrency: '', toCurrency: '', rate: '', source: '', effectiveDate: new Date().toISOString().split('T')[0] })
        },
      }
    )
  }

  return (
    <div className="rounded-lg border bg-card p-6 shadow-sm">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Exchange Rates</h1>
            <p className="text-muted-foreground">Manage currency exchange rates for multi-currency loans</p>
          </div>
          <button
            onClick={() => setShowForm(true)}
            disabled={limits != null && !limits.canAddMore}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Add Rate
          </button>
        </div>

        {/* Currency Limits Banner */}
        {limits && !limits.canAddMore && (
          <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
            You have reached your plan limit of {limits.maxCurrencies} currencies. Upgrade to add more.
          </div>
        )}

        {limits && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <ArrowRightLeft className="h-4 w-4" />
            {limits.currentCurrencies.length} of {limits.maxCurrencies === 2147483647 ? 'unlimited' : limits.maxCurrencies} currencies used
            {limits.currentCurrencies.length > 0 && (
              <span>({limits.currentCurrencies.join(', ')})</span>
            )}
          </div>
        )}

        {/* Add Rate Form */}
        {showForm && (
          <form onSubmit={handleSubmit} className="rounded-md border bg-muted/20 p-4">
            <h3 className="text-sm font-semibold">New Exchange Rate</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-5">
              <select
                value={form.fromCurrency}
                onChange={(e) => setForm({ ...form, fromCurrency: e.target.value })}
                required
                aria-label="From currency"
                className="h-10 rounded-md border bg-background px-3 text-sm"
              >
                <option value="">From</option>
                {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select
                value={form.toCurrency}
                onChange={(e) => setForm({ ...form, toCurrency: e.target.value })}
                required
                aria-label="To currency"
                className="h-10 rounded-md border bg-background px-3 text-sm"
              >
                <option value="">To</option>
                {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <input
                type="number"
                step="0.000001"
                value={form.rate}
                onChange={(e) => setForm({ ...form, rate: e.target.value })}
                placeholder="Rate"
                required
                aria-label="Exchange rate"
                className="h-10 rounded-md border bg-background px-3 text-sm"
              />
              <input
                type="date"
                value={form.effectiveDate}
                onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })}
                required
                aria-label="Effective date"
                className="h-10 rounded-md border bg-background px-3 text-sm"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={createRate.isPending}
                  className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="inline-flex h-10 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted"
                >
                  Cancel
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Table */}
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <p className="text-muted-foreground">Loading rates...</p>
          </div>
        ) : rates.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12">
            <p className="text-lg font-medium">No exchange rates</p>
            <p className="mt-1 text-sm text-muted-foreground">Add rates to enable multi-currency support</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-3 text-left font-medium">From</th>
                    <th className="px-4 py-3 text-left font-medium">To</th>
                    <th className="px-4 py-3 text-right font-medium">Rate</th>
                    <th className="px-4 py-3 text-left font-medium">Source</th>
                    <th className="px-4 py-3 text-left font-medium">Effective Date</th>
                  </tr>
                </thead>
                <tbody>
                  {rates.map((rate) => (
                    <tr key={rate.id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="px-4 py-3 font-mono">{rate.fromCurrency}</td>
                      <td className="px-4 py-3 font-mono">{rate.toCurrency}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{rate.rate}</td>
                      <td className="px-4 py-3">{rate.source ?? '—'}</td>
                      <td className="px-4 py-3">{rate.effectiveDate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pagination && pagination.totalPages > 1 && (
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  Page {pagination.page + 1} of {pagination.totalPages}
                </p>
                <div className="flex gap-2">
                  <button
                    disabled={pagination.isFirst}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    disabled={pagination.isLast}
                    onClick={() => setPage((p) => p + 1)}
                    className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
