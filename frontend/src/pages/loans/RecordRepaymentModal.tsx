import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { X } from 'lucide-react'
import { useRecordRepayment } from '@/hooks/useLoans'
import { useEditRepayment } from '@/hooks/usePayments'
import { paymentsApi } from '@/api/payments.api'
import { checkFileSize } from '@/lib/uploadLimits'
import { formatCurrency } from '@/lib/format'
import { formatDate } from '@/lib/date'
import { cn } from '@/lib/utils'
import type { Loan, RepaymentScheduleEntry } from '@/types/loan.types'
import type { Payment } from '@/types/payment.types'

const PAYMENT_METHODS: { value: string; label: string }[] = [
  { value: 'BANK_TRANSFER', label: 'Bank transfer' },
  { value: 'MOBILE_MONEY', label: 'Mobile money' },
  { value: 'CASH', label: 'Cash' },
  { value: 'OTHER', label: 'Other' },
]

interface Props {
  loan: Loan
  schedule: RepaymentScheduleEntry[]
  onClose: () => void
  /** When provided, the modal opens in edit mode and saves via PUT /payments/{id}. */
  editing?: Payment
}

interface AllocationDraft {
  scheduleId: string
  selected: boolean
  amount: string
}

export function RecordRepaymentModal({ loan, schedule, onClose, editing }: Props) {
  const isEdit = !!editing
  const recordRepayment = useRecordRepayment(loan.id)
  const editRepayment = useEditRepayment(loan.id)
  const today = new Date().toISOString().split('T')[0]

  // In edit mode, include the entries this payment was already allocated to
  // (their status may now be PAID, so they wouldn't normally appear in `unpaid`).
  const editingAllocationIds = useMemo(
    () => new Set((editing?.allocations ?? []).map((a) => a.repaymentScheduleId)),
    [editing],
  )
  const editingAllocAmounts = useMemo(() => {
    const map = new Map<string, number>()
    ;(editing?.allocations ?? []).forEach((a) => map.set(a.repaymentScheduleId, parseFloat(a.amount) || 0))
    return map
  }, [editing])

  const selectableEntries = useMemo(
    () =>
      schedule
        .filter((e) =>
          e.status === 'PENDING' ||
          e.status === 'PARTIAL' ||
          e.status === 'OVERDUE' ||
          editingAllocationIds.has(e.id),
        )
        .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()),
    [schedule, editingAllocationIds],
  )

  // Returns the amount remaining for an entry. In edit mode, treat the editing payment's
  // existing allocation as if it weren't applied yet (so the user can keep or move it).
  const getRemaining = (e: RepaymentScheduleEntry): number => {
    const expected = e.expectedAmount
    const paid = e.actualAmountPaid ?? 0
    const ownedByEditing = editingAllocAmounts.get(e.id) ?? 0
    return Math.max(expected - (paid - ownedByEditing), 0)
  }

  const [allocations, setAllocations] = useState<AllocationDraft[]>(() =>
    selectableEntries.map((e, idx) => {
      const editingAmount = editingAllocAmounts.get(e.id)
      const remaining = getRemaining(e)
      const isAlreadyAllocated = editingAmount != null
      return {
        scheduleId: e.id,
        selected: isAlreadyAllocated || (!isEdit && idx === 0),
        amount: isAlreadyAllocated
          ? editingAmount.toFixed(2)
          : !isEdit && idx === 0
            ? remaining.toFixed(2)
            : '',
      }
    }),
  )

  const [date, setDate] = useState(editing?.paymentDate?.split('T')[0] ?? today)
  const [method, setMethod] = useState<string>(editing?.paymentMethod ?? 'BANK_TRANSFER')
  const [reference, setReference] = useState(editing?.paymentReference ?? '')
  const [proofPath, setProofPath] = useState<string | null>(editing?.proofOfPaymentPath ?? null)
  const [uploading, setUploading] = useState(false)

  const totalAllocated = allocations
    .filter((a) => a.selected)
    .reduce((s, a) => s + (parseFloat(a.amount) || 0), 0)

  const errors: string[] = []
  allocations.forEach((a) => {
    if (!a.selected) return
    const entry = selectableEntries.find((e) => e.id === a.scheduleId)
    if (!entry) return
    const remaining = getRemaining(entry)
    const amt = parseFloat(a.amount) || 0
    if (amt <= 0) errors.push(`Period ${entry.periodNumber}: enter an amount`)
    else if (amt > remaining) errors.push(`Period ${entry.periodNumber}: ${formatCurrency(amt, loan.currency, 0)} exceeds remaining ${formatCurrency(remaining, loan.currency, 0)}`)
  })
  if (totalAllocated <= 0) errors.push('Select at least one installment')

  const toggleSelect = (idx: number) => {
    setAllocations((prev) => {
      const next = [...prev]
      const wasSelected = next[idx].selected
      if (!wasSelected) {
        const e = selectableEntries[idx]
        const remaining = getRemaining(e)
        next[idx] = { ...next[idx], selected: true, amount: remaining.toFixed(2) }
      } else {
        next[idx] = { ...next[idx], selected: false, amount: '' }
      }
      return next
    })
  }

  const handleProofUpload = async (file: File) => {
    if (!checkFileSize(file)) return
    setUploading(true)
    try {
      const res = await paymentsApi.uploadProof(file)
      setProofPath(res.data.data.path)
      toast.success('Proof uploaded')
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? 'Failed to upload proof')
    } finally {
      setUploading(false)
    }
  }

  const handleSubmit = () => {
    if (errors.length > 0) {
      toast.error(errors[0])
      return
    }
    const payload = {
      amount: totalAllocated,
      currency: loan.currency,
      paymentMethod: method,
      paymentReference: reference || undefined,
      paymentDate: date,
      proofOfPaymentPath: proofPath || undefined,
      allocations: allocations
        .filter((a) => a.selected)
        .map((a) => ({ repaymentScheduleId: a.scheduleId, amount: parseFloat(a.amount) })),
    }
    if (isEdit && editing) {
      editRepayment.mutate({ id: editing.id, data: payload }, { onSuccess: onClose })
    } else {
      recordRepayment.mutate(payload, { onSuccess: onClose })
    }
  }

  if (selectableEntries.length === 0) {
    return (
      <Backdrop onClose={onClose}>
        <p className="text-sm">No unpaid installments — this loan is fully repaid.</p>
        <div className="mt-4 flex justify-end">
          <button onClick={onClose} className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted">Close</button>
        </div>
      </Backdrop>
    )
  }

  return (
    <Backdrop onClose={onClose}>
      <div className="flex items-start justify-between border-b pb-3">
        <div>
          <h3 className="text-base font-semibold">{isEdit ? 'Edit repayment' : 'Make repayment'}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">{loan.loanCode} · {loan.lenderName}</p>
        </div>
        <button onClick={onClose} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted">
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Installment selector */}
      <div className="mt-4 space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Apply to installment(s)</p>
        <div className="max-h-56 overflow-y-auto rounded-lg border">
          {selectableEntries.map((e, idx) => {
            const expected = e.expectedAmount
            const paid = e.actualAmountPaid ?? 0
            const remaining = getRemaining(e)
            const a = allocations[idx]
            const overdue = e.status === 'OVERDUE'
            return (
              <label
                key={e.id}
                className={cn(
                  'flex cursor-pointer items-center gap-3 border-b px-3 py-2 last:border-0 hover:bg-muted/30',
                  a.selected && 'bg-primary/5',
                )}
              >
                <input
                  type="checkbox"
                  checked={a.selected}
                  onChange={() => toggleSelect(idx)}
                  className="h-4 w-4 rounded border-input"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">
                    Period {e.periodNumber} · Due {formatDate(e.dueDate)}
                    {overdue && <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-red-700 dark:bg-red-950/30 dark:text-red-400">Overdue</span>}
                    {e.status === 'PARTIAL' && <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-700 dark:bg-amber-950/30 dark:text-amber-400">Partial</span>}
                  </p>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    {formatCurrency(remaining, loan.currency, 2)} remaining
                    {paid > 0 && ` · ${formatCurrency(paid, loan.currency, 2)} paid of ${formatCurrency(expected, loan.currency, 2)}`}
                  </p>
                </div>
                {a.selected && (
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-muted-foreground">{loan.currency}</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max={remaining}
                      value={a.amount}
                      onChange={(ev) =>
                        setAllocations((prev) => {
                          const next = [...prev]
                          next[idx] = { ...next[idx], amount: ev.target.value }
                          return next
                        })
                      }
                      onClick={(e) => e.preventDefault()}
                      onMouseDown={(e) => e.stopPropagation()}
                      className="w-28 rounded-md border border-input bg-background px-2 py-1 text-right text-sm"
                    />
                  </div>
                )}
              </label>
            )
          })}
        </div>
        <p className="pt-1 text-xs">
          <span className="text-muted-foreground">Total payment: </span>
          <span className="font-semibold tabular-nums">{formatCurrency(totalAllocated, loan.currency, 2)}</span>
        </p>
      </div>

      {/* Payment details */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Payment date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Method</label>
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
          >
            {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </div>
        <div className="col-span-2 space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Reference (optional)</label>
          <input
            type="text"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="e.g. transfer ref number, mobile money txn ID"
            className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
          />
        </div>
        <div className="col-span-2 space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Proof of payment (optional)</label>
          <div className="flex items-center gap-2">
            <input
              type="file"
              accept="image/*,application/pdf"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) handleProofUpload(f)
              }}
              disabled={uploading}
              className="block w-full text-xs file:mr-3 file:rounded-md file:border file:border-input file:bg-background file:px-3 file:py-1.5 file:text-xs file:font-medium hover:file:bg-muted"
            />
            {proofPath && (
              <button onClick={() => setProofPath(null)} className="text-xs text-muted-foreground hover:underline">
                Remove
              </button>
            )}
          </div>
          {proofPath && <p className="text-[11px] text-emerald-700 dark:text-emerald-400">Uploaded ✓</p>}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between border-t pt-3">
        <p className="text-xs text-muted-foreground">{errors[0] ?? 'Ready to record'}</p>
        <div className="flex gap-2">
          <button onClick={onClose} className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted">
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={errors.length > 0 || recordRepayment.isPending || editRepayment.isPending || uploading}
            className="rounded-md bg-emerald-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {(recordRepayment.isPending || editRepayment.isPending)
              ? 'Saving…'
              : isEdit ? 'Save changes' : 'Make repayment'}
          </button>
        </div>
      </div>
    </Backdrop>
  )
}

function Backdrop({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        className="w-full max-w-2xl rounded-xl border bg-card p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  )
}
