import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import type { TaskStatus } from '@/types/task.types'

export type ForceCloseReason = 'PAID_OFFLINE' | 'RECORDED_ELSEWHERE' | 'MANUALLY_COMPLETED' | 'CANCELLED'

type Props = {
  isSubmitting: boolean
  onSubmit: (vars: { status: TaskStatus; closureReason: ForceCloseReason; note: string | undefined }) => void
  onCancel: () => void
}

export function ForceCloseModal({ isSubmitting, onSubmit, onCancel }: Props) {
  const [reason, setReason] = useState<ForceCloseReason>('PAID_OFFLINE')
  const [note, setNote] = useState('')

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onCancel() }}
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-xl border bg-card p-5 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold">Force close repayment task</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Use this only when the auto-close didn't fire — e.g. the borrower paid offline or the payment was recorded against another loan. This skips the schedule entry and is logged on the audit trail.
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Reason</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value as ForceCloseReason)}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
            >
              <option value="PAID_OFFLINE">Paid offline (cash, in person, etc.)</option>
              <option value="RECORDED_ELSEWHERE">Recorded elsewhere (different loan / entry)</option>
              <option value="MANUALLY_COMPLETED">Manual override (other)</option>
              <option value="CANCELLED">Cancel — no longer applicable</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Note <span className="text-muted-foreground/50">(optional)</span></label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. cash payment received 26 Apr, receipt #1234"
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2 border-t pt-3">
          <button
            onClick={onCancel}
            className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted"
          >
            Cancel
          </button>
          <button
            disabled={isSubmitting}
            onClick={() => {
              const status: TaskStatus = reason === 'CANCELLED' ? 'CANCELLED' : 'COMPLETED'
              onSubmit({ status, closureReason: reason, note: note || undefined })
            }}
            className="inline-flex h-9 items-center rounded-md bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {isSubmitting ? 'Closing…' : 'Force close'}
          </button>
        </div>
      </div>
    </div>
  )
}
