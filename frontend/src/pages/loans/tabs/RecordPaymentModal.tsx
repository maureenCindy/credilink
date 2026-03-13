import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { paymentsApi } from '@/api/payments.api'
import { queryKeys } from '@/lib/query-keys'
import type { RepaymentScheduleEntry } from '@/types/loan.types'
import type { PaymentMethod } from '@/types/payment.types'
import { X } from 'lucide-react'

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'MOBILE_MONEY', label: 'Mobile Money' },
  { value: 'CASH', label: 'Cash' },
  { value: 'OTHER', label: 'Other' },
]

interface RecordPaymentModalProps {
  entry: RepaymentScheduleEntry
  loanId: string
  currency: string
  fmtCurrency: (amount: number, currency: string) => string
  fmtDate: (dateStr: string) => string
  onClose: () => void
}

export function RecordPaymentModal({
  entry,
  loanId,
  currency,
  fmtCurrency,
  fmtDate,
  onClose,
}: RecordPaymentModalProps) {
  const queryClient = useQueryClient()
  const remaining = entry.expectedAmount - (entry.actualAmountPaid ?? 0)

  const [amount, setAmount] = useState(remaining > 0 ? remaining : entry.expectedAmount)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('BANK_TRANSFER')
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0])
  const [paymentReference, setPaymentReference] = useState('')

  const recordPayment = useMutation({
    mutationFn: () =>
      paymentsApi.record({
        repaymentScheduleId: entry.id,
        loanId,
        amount,
        currency,
        paymentMethod,
        paymentDate,
        paymentReference: paymentReference || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.repayments(loanId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.detail(loanId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.all })
      onClose()
    },
  })

  const inputClass =
    'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="w-full max-w-md rounded-xl border bg-card shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b px-5 py-4">
          <div>
            <p className="text-[15px] font-semibold">Record payment</p>
            <p className="text-xs text-muted-foreground">
              Period {entry.periodNumber} · Due {fmtDate(entry.dueDate)}
            </p>
          </div>
          <button onClick={onClose} className="rounded-md p-1 hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Expected amount banner */}
        <div className="border-b bg-muted/30 px-5 py-3">
          <div className="flex items-baseline justify-between text-[13px]">
            <span className="text-muted-foreground">Expected amount</span>
            <span className="font-semibold tabular-nums">{fmtCurrency(entry.expectedAmount, currency)}</span>
          </div>
          {entry.actualAmountPaid != null && entry.actualAmountPaid > 0 && (
            <div className="mt-1 flex items-baseline justify-between text-[13px]">
              <span className="text-muted-foreground">Already paid</span>
              <span className="font-medium tabular-nums text-emerald-600">
                {fmtCurrency(entry.actualAmountPaid, currency)}
              </span>
            </div>
          )}
        </div>

        {/* Form */}
        <div className="space-y-4 px-5 py-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Amount <span className="text-destructive">*</span></label>
            <input
              type="number"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              className={inputClass}
              placeholder="Enter payment amount"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Payment method <span className="text-destructive">*</span></label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className={inputClass}
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Payment date <span className="text-destructive">*</span></label>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium">Reference (optional)</label>
            <input
              type="text"
              value={paymentReference}
              onChange={(e) => setPaymentReference(e.target.value)}
              className={inputClass}
              placeholder="e.g. bank transaction ref"
            />
          </div>
        </div>

        {/* Error */}
        {recordPayment.isError && (
          <div className="mx-5 mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {(recordPayment.error as any)?.response?.data?.message ?? 'Failed to record payment.'}
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t px-5 py-3">
          <button
            onClick={onClose}
            className="h-9 rounded-md border px-4 text-sm font-medium hover:bg-muted"
          >
            Cancel
          </button>
          <button
            onClick={() => recordPayment.mutate()}
            disabled={recordPayment.isPending || amount <= 0}
            className="h-9 rounded-md bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {recordPayment.isPending ? 'Recording...' : 'Record payment'}
          </button>
        </div>
      </div>
    </div>
  )
}
