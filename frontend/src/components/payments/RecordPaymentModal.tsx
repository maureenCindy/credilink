import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Loader2, X } from 'lucide-react'
import { useRecordRepayment } from '@/hooks/useLoans'
import { useEditRepayment } from '@/hooks/usePayments'
import { useFocusTrap } from '@/hooks/useFocusTrap'
import { paymentsApi } from '@/api/payments.api'
import { checkFileSize } from '@/lib/uploadLimits'
import { getErrorMessage } from '@/lib/api-error'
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
  /**
   * Optional schedule entry to pre-select when opening in record mode (e.g. when launched
   * from a repayment task tied to a specific period). Falls back to the first selectable
   * entry if not provided or not found.
   */
  defaultEntryId?: string
}

interface AllocationDraft {
  scheduleId: string
  selected: boolean
  amount: string
}

export function RecordPaymentModal({ loan, schedule, onClose, editing, defaultEntryId }: Props) {
  const isEdit = !!editing
  const recordRepayment = useRecordRepayment(loan.id)
  const editRepayment = useEditRepayment(loan.id)
  const today = new Date().toISOString().split('T')[0]
  // Date guards: a payment can't be dated before the loan was disbursed (the obligation
  // didn't exist yet) or in the future (we're recording observed events, not promises).
  // Both bounds are enforced via `min`/`max` on the input plus a manual recheck on submit.
  const minDate = loan.disbursementDate?.slice(0, 10) ?? ''
  const maxDate = today

  // Stable IDs for label/input pairing — ensures screen readers announce the right field
  // even with multiple modals on the page.
  const uid = useId()
  const dateId = `${uid}-date`
  const methodId = `${uid}-method`
  const referenceId = `${uid}-reference`
  const proofId = `${uid}-proof`
  const titleId = `${uid}-title`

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

  // Default-select either the explicitly requested entry (e.g. from a repayment task that
  // names a specific period) or the first selectable entry. Falls back to "first" if the
  // requested id isn't in the selectable set (e.g. that period was already paid).
  const defaultIdx = useMemo(() => {
    if (isEdit) return -1
    if (defaultEntryId) {
      const idx = selectableEntries.findIndex((e) => e.id === defaultEntryId)
      if (idx >= 0) return idx
    }
    return selectableEntries.length > 0 ? 0 : -1
  }, [isEdit, defaultEntryId, selectableEntries])

  const [allocations, setAllocations] = useState<AllocationDraft[]>(() =>
    selectableEntries.map((e, idx) => {
      const editingAmount = editingAllocAmounts.get(e.id)
      const remaining = getRemaining(e)
      const isAlreadyAllocated = editingAmount != null
      const isDefault = idx === defaultIdx
      return {
        scheduleId: e.id,
        selected: isAlreadyAllocated || isDefault,
        amount: isAlreadyAllocated
          ? editingAmount.toFixed(2)
          : isDefault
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
  // Single dirty flag flipped by any user-initiated input. Avoids comparing every field
  // against its initial value, which is fiddly given the pre-selected installment defaults.
  const [hasInteracted, setHasInteracted] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const isPending = recordRepayment.isPending || editRepayment.isPending
  const isSucceeded = recordRepayment.isSuccess || editRepayment.isSuccess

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
    if (amt < 0.01) errors.push(`Period ${entry.periodNumber}: enter an amount`)
    else if (amt > remaining) errors.push(`Period ${entry.periodNumber}: ${formatCurrency(amt, loan.currency, 0)} exceeds remaining ${formatCurrency(remaining, loan.currency, 0)}`)
  })
  if (totalAllocated <= 0) errors.push('Select at least one installment')
  // Bound the date range. Backend doesn't currently enforce these, so the frontend is the
  // safety net. Both checks tolerate empty `minDate` (some legacy loans may not have a
  // disbursement date populated).
  if (date && date > maxDate) errors.push("Payment date can't be in the future")
  if (date && minDate && date < minDate) errors.push(`Payment date can't be before disbursement (${formatDate(minDate)})`)

  const toggleSelect = (idx: number) => {
    setHasInteracted(true)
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
    setHasInteracted(true)
    setUploading(true)
    try {
      const res = await paymentsApi.uploadProof(file)
      setProofPath(res.data.data.path)
      toast.success('Proof uploaded')
    } catch (e) {
      toast.error(getErrorMessage(e, 'Failed to upload proof'))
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

  // Confirm before discarding typed data. Skipped on successful submit (the close was
  // intended) and when the user hasn't interacted yet (fresh open).
  const handleCloseRequest = () => {
    if (hasInteracted && !isSucceeded) {
      // eslint-disable-next-line no-alert
      const ok = window.confirm('Discard this payment? Any details you entered will be lost.')
      if (!ok) return
    }
    onClose()
  }

  // Esc closes via the same dirty-aware path. We listen on document-level keydown rather
  // than the modal node so the handler still fires when focus is on the body (e.g. user
  // clicked the backdrop and then pressed Esc).
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        handleCloseRequest()
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
    // handleCloseRequest intentionally omitted — its closure captures the latest dirty state
    // via React refs through hasInteracted/isSucceeded, which are also in scope on each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasInteracted, isSucceeded])

  // Browser-level guard against accidental tab close / refresh while editing.
  useEffect(() => {
    if (!hasInteracted || isSucceeded) return
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [hasInteracted, isSucceeded])

  if (selectableEntries.length === 0) {
    return (
      <Backdrop onClose={handleCloseRequest} labelledBy={titleId}>
        <div className="flex items-start justify-between border-b pb-3">
          <h3 id={titleId} className="text-base font-semibold">No installments to allocate</h3>
          <button
            onClick={handleCloseRequest}
            aria-label="Close"
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-3 text-sm">This loan is fully repaid — there are no remaining periods to record a payment against.</p>
        <div className="mt-4 flex justify-end">
          <button onClick={handleCloseRequest} className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted">Close</button>
        </div>
      </Backdrop>
    )
  }

  return (
    <Backdrop onClose={handleCloseRequest} labelledBy={titleId}>
      <div className="flex items-start justify-between border-b pb-3">
        <div>
          <h3 id={titleId} className="text-base font-semibold">{isEdit ? 'Edit payment' : 'Record payment'}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">{loan.loanCode} · {loan.lenderName}</p>
        </div>
        <button
          onClick={handleCloseRequest}
          aria-label="Close"
          className="rounded-md p-1.5 text-muted-foreground hover:bg-muted"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Installment selector */}
      <div className="mt-4 space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Apply to installment(s)</p>
        <div className="max-h-56 overflow-y-auto rounded-lg border" role="group" aria-label="Installments">
          {selectableEntries.map((e, idx) => {
            const expected = e.expectedAmount
            const paid = e.actualAmountPaid ?? 0
            const remaining = getRemaining(e)
            const a = allocations[idx]
            const overdue = e.status === 'OVERDUE'
            const checkboxId = `${uid}-alloc-${idx}`
            const amountId = `${uid}-amount-${idx}`
            return (
              // Row is a flex container, NOT a <label> — so the amount input doesn't need the
              // preventDefault/stopPropagation hack to keep clicks from toggling the checkbox.
              <div
                key={e.id}
                className={cn(
                  'flex items-center gap-3 border-b px-3 py-2 last:border-0 hover:bg-muted/30',
                  a.selected && 'bg-primary/5',
                )}
              >
                <input
                  id={checkboxId}
                  type="checkbox"
                  checked={a.selected}
                  onChange={() => toggleSelect(idx)}
                  className="h-4 w-4 rounded border-input"
                  aria-label={`Apply to period ${e.periodNumber}`}
                />
                <label htmlFor={checkboxId} className="min-w-0 flex-1 cursor-pointer">
                  <p className="text-sm font-medium">
                    Period {e.periodNumber} · Due {formatDate(e.dueDate)}
                    {overdue && <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-red-700 dark:bg-red-950/30 dark:text-red-400">Overdue</span>}
                    {e.status === 'PARTIAL' && <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-700 dark:bg-amber-950/30 dark:text-amber-400">Partial</span>}
                  </p>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    {formatCurrency(remaining, loan.currency, 2)} remaining
                    {paid > 0 && ` · ${formatCurrency(paid, loan.currency, 2)} paid of ${formatCurrency(expected, loan.currency, 2)}`}
                  </p>
                </label>
                {a.selected && (
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-muted-foreground" aria-hidden="true">{loan.currency}</span>
                    <input
                      id={amountId}
                      type="number"
                      step="0.01"
                      min="0.01"
                      max={remaining}
                      value={a.amount}
                      aria-label={`Amount for period ${e.periodNumber} in ${loan.currency}`}
                      onChange={(ev) => {
                        setHasInteracted(true)
                        setAllocations((prev) => {
                          const next = [...prev]
                          next[idx] = { ...next[idx], amount: ev.target.value }
                          return next
                        })
                      }}
                      className="w-28 rounded-md border border-input bg-background px-2 py-1 text-right text-sm"
                    />
                  </div>
                )}
              </div>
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
          <label htmlFor={dateId} className="text-xs font-medium text-muted-foreground">Payment date</label>
          <input
            id={dateId}
            type="date"
            value={date}
            min={minDate || undefined}
            max={maxDate}
            onChange={(e) => { setHasInteracted(true); setDate(e.target.value) }}
            className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor={methodId} className="text-xs font-medium text-muted-foreground">Method</label>
          <select
            id={methodId}
            value={method}
            onChange={(e) => { setHasInteracted(true); setMethod(e.target.value) }}
            className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
          >
            {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </div>
        <div className="col-span-2 space-y-1">
          <label htmlFor={referenceId} className="text-xs font-medium text-muted-foreground">Reference (optional)</label>
          <input
            id={referenceId}
            type="text"
            value={reference}
            onChange={(e) => { setHasInteracted(true); setReference(e.target.value) }}
            placeholder="e.g. transfer ref number, mobile money txn ID"
            className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
          />
        </div>
        <div className="col-span-2 space-y-1">
          <label htmlFor={proofId} className="text-xs font-medium text-muted-foreground">Proof of payment (optional)</label>
          <div className="flex items-center gap-2">
            <input
              id={proofId}
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) handleProofUpload(f)
              }}
              disabled={uploading}
              className="block w-full text-xs file:mr-3 file:rounded-md file:border file:border-input file:bg-background file:px-3 file:py-1.5 file:text-xs file:font-medium hover:file:bg-muted disabled:opacity-50"
            />
            {proofPath && !uploading && (
              <button
                onClick={() => {
                  setHasInteracted(true)
                  // Drop the local reference first so the UI feels instant. The server-side
                  // delete is fire-and-forget — if it fails we log it but don't block the
                  // user's flow on storage hygiene. In edit mode we *don't* delete: the file
                  // belongs to the existing payment until the form submits with a different
                  // path (or no path), at which point the backend `editRepayment` flow can
                  // garbage-collect the previous proof. Deleting here would corrupt the
                  // saved record if the user then cancels the edit.
                  const pathToDelete = isEdit ? null : proofPath
                  setProofPath(null)
                  if (fileInputRef.current) fileInputRef.current.value = ''
                  if (pathToDelete) {
                    paymentsApi.deleteOrphanProof(pathToDelete).catch((err) => {
                      // Non-blocking — the worst case is one orphan file in storage.
                      console.warn('Failed to delete orphan proof:', err)
                    })
                  }
                }}
                className="text-xs text-muted-foreground hover:underline"
              >
                Remove
              </button>
            )}
          </div>
          {uploading && (
            <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> Uploading…
            </p>
          )}
          {proofPath && !uploading && <p className="text-[11px] text-emerald-700 dark:text-emerald-400">Uploaded ✓</p>}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between border-t pt-3">
        <p className="text-xs text-muted-foreground">
          {errors[0] ?? (isEdit ? 'Ready to save changes' : 'Ready to record')}
        </p>
        <div className="flex gap-2">
          <button onClick={handleCloseRequest} className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted">
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={errors.length > 0 || isPending || uploading}
            className="rounded-md bg-emerald-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isPending
              ? 'Saving…'
              : isEdit ? 'Save changes' : 'Record payment'}
          </button>
        </div>
      </div>
    </Backdrop>
  )
}

function Backdrop({
  children,
  onClose,
  labelledBy,
}: {
  children: React.ReactNode
  onClose: () => void
  labelledBy: string
}) {
  // Focus trap on the panel: keyboard users can't Tab out of the modal, and focus is
  // restored to the trigger when the modal unmounts.
  const panelRef = useFocusTrap<HTMLDivElement>(true)
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border bg-card p-5 shadow-xl"
      >
        {children}
      </div>
    </div>
  )
}
