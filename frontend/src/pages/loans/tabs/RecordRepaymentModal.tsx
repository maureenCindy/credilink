import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { paymentsApi } from '@/api/payments.api'
import { checkFileSize } from '@/lib/uploadLimits'
import { queryKeys } from '@/lib/query-keys'
import type { PaymentMethod } from '@/types/payment.types'
import { X, Upload } from 'lucide-react'
import { cn } from '@/lib/utils'

const METHOD_LABELS: Record<string, string> = {
  BANK_TRANSFER: 'Bank Transfer',
  MOBILE_MONEY: 'Mobile Money',
  CASH: 'Cash',
  OTHER: 'Other',
}

interface RecordRepaymentModalProps {
  loanId: string
  currency: string
  expectedAmount?: number
  periodNumber?: number
  scheduleEntryId?: string
  onClose: () => void
  /** Legacy props — ignored if not provided */
  task?: any
  entry?: any
}

export function RecordRepaymentModal({
  loanId,
  currency,
  expectedAmount,
  periodNumber,
  scheduleEntryId,
  onClose,
  task: _task,
  entry,
}: RecordRepaymentModalProps) {
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Support legacy props
  const resolvedExpected = expectedAmount ?? entry?.expectedAmount
  const resolvedPeriod = periodNumber ?? entry?.periodNumber
  const resolvedScheduleId = scheduleEntryId ?? entry?.id

  const [amount, setAmount] = useState(resolvedExpected ?? 0)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('BANK_TRANSFER')
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0])
  const [paymentReference, setPaymentReference] = useState('')
  const [proofFile, setProofFile] = useState<File | null>(null)

  const amountError = amount <= 0 ? 'Amount must be positive' : null

  const recordPayment = useMutation({
    mutationFn: async () => {
      let proofPath: string | undefined
      if (proofFile) {
        const res = await paymentsApi.uploadProof(proofFile)
        proofPath = res.data.data.path
      }
      return paymentsApi.record({
        repaymentScheduleId: resolvedScheduleId,
        loanId,
        amount,
        currency,
        paymentMethod,
        paymentDate,
        paymentReference: paymentReference || undefined,
        proofOfPaymentPath: proofPath,
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.repayments(loanId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.detail(loanId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all })
      onClose()
    },
  })

  const inputClass =
    'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border bg-card shadow-xl">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <div>
            <p className="text-[15px] font-semibold">Record Payment</p>
            <p className="text-xs text-muted-foreground">
              {resolvedPeriod ? `Period ${resolvedPeriod} · ` : ''}{currency} payment
            </p>
          </div>
          <button onClick={onClose} className="rounded-md p-1 hover:bg-muted"><X className="h-4 w-4" /></button>
        </div>

        {resolvedExpected != null && resolvedExpected > 0 && (
          <div className="border-b bg-muted/30 px-5 py-3">
            <div className="flex items-baseline justify-between text-[13px]">
              <span className="text-muted-foreground">Expected amount</span>
              <span className="font-semibold tabular-nums">{currency} {resolvedExpected.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Partial payments allowed. Multiple payments can be made against one period.
            </p>
          </div>
        )}

        <div className="space-y-4 px-5 py-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Amount <span className="text-destructive">*</span></label>
            <input type="number" step="0.01" min="0.01" value={amount || ''} onChange={(e) => setAmount(Number(e.target.value))} className={cn(inputClass, amountError && 'border-destructive')} placeholder="0.00" />
            {amountError && <p className="text-[11px] text-destructive">{amountError}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Method <span className="text-destructive">*</span></label>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)} className={inputClass}>
                {Object.entries(METHOD_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Date <span className="text-destructive">*</span></label>
              <input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} className={inputClass} />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium">Transaction reference</label>
            <input type="text" value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} className={inputClass} placeholder="e.g. bank ref, receipt number" />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium">Proof of payment</label>
            <input ref={fileInputRef} type="file" onChange={(e) => {
              const f = e.target.files?.[0] ?? null
              if (f && !checkFileSize(f)) {
                if (fileInputRef.current) fileInputRef.current.value = ''
                return
              }
              setProofFile(f)
            }} className="hidden" accept=".pdf,.jpg,.jpeg,.png" />
            {proofFile ? (
              <div className="flex items-center gap-2 rounded-md border bg-muted/20 px-3 py-2">
                <Upload className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="flex-1 truncate text-sm">{proofFile.name}</span>
                <button type="button" onClick={() => { setProofFile(null); if (fileInputRef.current) fileInputRef.current.value = '' }} className="rounded p-0.5 text-muted-foreground hover:text-foreground"><X className="h-3.5 w-3.5" /></button>
              </div>
            ) : (
              <button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-dashed text-sm text-muted-foreground hover:border-primary hover:text-primary">
                <Upload className="h-3.5 w-3.5" /> Attach proof
              </button>
            )}
          </div>
        </div>

        {recordPayment.isError && (
          <div className="mx-5 mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
            {(recordPayment.error as any)?.response?.data?.message ?? 'Failed to record payment.'}
          </div>
        )}

        <div className="flex items-center justify-between border-t px-5 py-3">
          <p className="text-[11px] text-muted-foreground">Will be sent for verification</p>
          <div className="flex gap-2">
            <button onClick={onClose} className="h-9 rounded-md border px-4 text-sm font-medium hover:bg-muted">Cancel</button>
            <button onClick={() => recordPayment.mutate()} disabled={recordPayment.isPending || !!amountError || amount <= 0} className="h-9 rounded-md bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50">
              {recordPayment.isPending ? 'Recording...' : 'Record Payment'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
