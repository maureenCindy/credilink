import { useState } from 'react'
import {
  useExchangeRates,
  useCurrencyLimits,
  useCreateExchangeRate,
  useUpdateExchangeRate,
  useDeleteExchangeRate,
} from '@/hooks/useExchangeRates'
import { Plus, ArrowRightLeft, Pencil, Trash2, Check, X as XIcon } from 'lucide-react'
import { CURRENCY_CODES as CURRENCIES } from '@/lib/currency'

export default function ExchangeRatesPage() {
  const [page, setPage] = useState(0)
  const [showForm, setShowForm] = useState(false)

  const { data, isLoading } = useExchangeRates({ page, size: 20 })
  const { data: limitsData } = useCurrencyLimits()
  const createRate = useCreateExchangeRate()
  const updateRate = useUpdateExchangeRate()
  const deleteRate = useDeleteExchangeRate()

  const rates = data?.data ?? []
  const pagination = data?.pagination
  const limits = limitsData?.data

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editRate, setEditRate] = useState('')
  const [editSource, setEditSource] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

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
                    <th className="px-4 py-3 text-right font-medium" style={{ width: 140 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rates.map((rate) => {
                    const isEditing = editingId === rate.id
                    const isConfirmingDelete = confirmDeleteId === rate.id
                    return (
                      <tr key={rate.id} className="border-b last:border-0 hover:bg-muted/30">
                        <td className="px-4 py-3 font-mono">{rate.fromCurrency}</td>
                        <td className="px-4 py-3 font-mono">{rate.toCurrency}</td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {isEditing ? (
                            <input
                              type="number"
                              step="0.000001"
                              min="0"
                              value={editRate}
                              onChange={(e) => setEditRate(e.target.value)}
                              autoFocus
                              className="ml-auto h-8 w-32 rounded-md border bg-background px-2 text-right text-sm"
                            />
                          ) : (
                            rate.rate
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editSource}
                              onChange={(e) => setEditSource(e.target.value)}
                              placeholder="(optional)"
                              className="h-8 w-32 rounded-md border bg-background px-2 text-sm"
                            />
                          ) : (
                            rate.source ?? '—'
                          )}
                        </td>
                        <td className="px-4 py-3">{rate.effectiveDate}</td>
                        <td className="px-4 py-3 text-right">
                          {isConfirmingDelete ? (
                            <div className="flex items-center justify-end gap-1.5 text-xs">
                              <span className="text-muted-foreground">Delete?</span>
                              <button
                                disabled={deleteRate.isPending}
                                onClick={() =>
                                  deleteRate.mutate(rate.id, {
                                    onSuccess: () => setConfirmDeleteId(null),
                                  })
                                }
                                className="rounded-md bg-red-600 px-2 py-1 font-medium text-white hover:bg-red-500 disabled:opacity-50"
                              >
                                Yes
                              </button>
                              <button
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-md border px-2 py-1 hover:bg-muted"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : isEditing ? (
                            <div className="flex items-center justify-end gap-1">
                              <button
                                disabled={updateRate.isPending}
                                onClick={() => {
                                  const r = parseFloat(editRate)
                                  if (!Number.isFinite(r) || r <= 0) return
                                  updateRate.mutate(
                                    {
                                      id: rate.id,
                                      data: { rate: r, source: editSource || undefined },
                                    },
                                    { onSuccess: () => setEditingId(null) }
                                  )
                                }}
                                title="Save"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                onClick={() => setEditingId(null)}
                                title="Cancel"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md border hover:bg-muted"
                              >
                                <XIcon className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() => {
                                  setEditingId(rate.id)
                                  setEditRate(rate.rate)
                                  setEditSource(rate.source ?? '')
                                }}
                                title="Edit rate"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md border hover:bg-muted"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                onClick={() => setConfirmDeleteId(rate.id)}
                                title="Delete rate"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md border text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    )
                  })}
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
