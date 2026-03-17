import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { paymentsApi } from '@/api/payments.api'
import { queryKeys } from '@/lib/query-keys'
import { formatCurrency } from '@/lib/format'
import type { RepaymentScheduleEntry } from '@/types/loan.types'
import type { Task, InvestorPaymentMethod } from '@/types/task.types'
import type { PaymentMethod } from '@/types/payment.types'
import { X, Upload, Pencil, Check } from 'lucide-react'
import { cn } from '@/lib/utils'

const METHOD_LABELS: Record<string, string> = {
  BANK_TRANSFER: 'Bank Transfer',
  MOBILE_MONEY: 'Mobile Money',
  CASH: 'Cash',
  OTHER: 'Other',
}

interface RecordRepaymentModalProps {
  task: Task
  entry: RepaymentScheduleEntry
  loanId: string
  currency: string
  onClose: () => void
}

export function RecordRepaymentModal({
  task,
  entry,
  loanId,
  currency,
  onClose,
}: RecordRepaymentModalProps) {
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const remaining = entry.expectedAmount - (entry.actualAmountPaid ?? 0)

  const instructions = task.paymentInstructions
  const investorMethods = instructions?.paymentMethods ?? []
  const defaultMethod = investorMethods.find((m) => m.isDefault) ?? investorMethods[0]

  // Form state
  const [amount, setAmount] = useState(remaining > 0 ? remaining : entry.expectedAmount)
  const [selectedMethodId, setSelectedMethodId] = useState(defaultMethod?.id ?? '')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    defaultMethod?.method ?? 'BANK_TRANSFER',
  )
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0])
  const [paymentReference, setPaymentReference] = useState('')
  const [proofFile, setProofFile] = useState<File | null>(null)

  // Editable payment details
  const [editingDetails, setEditingDetails] = useState(false)
  const [editAccountName, setEditAccountName] = useState(defaultMethod?.accountName ?? '')
  const [editAccountNumber, setEditAccountNumber] = useState(defaultMethod?.accountNumber ?? '')
  const [editBankName, setEditBankName] = useState(defaultMethod?.bankName ?? '')
  const [editMobileProvider, setEditMobileProvider] = useState(defaultMethod?.mobileProvider ?? '')

  const selectedInvestorMethod = investorMethods.find((m) => m.id === selectedMethodId)

  function handleMethodSelect(method: InvestorPaymentMethod) {
    setSelectedMethodId(method.id)
    setPaymentMethod(method.method)
    setEditAccountName(method.accountName ?? '')
    setEditAccountNumber(method.accountNumber ?? '')
    setEditBankName(method.bankName ?? '')
    setEditMobileProvider(method.mobileProvider ?? '')
    setEditingDetails(false)
  }

  const amountError =
    amount <= 0
      ? 'Amount must be positive'
      : remaining > 0 && amount > remaining
        ? `Cannot exceed remaining balance of ${formatCurrency(remaining, currency)}`
        : null

  const uploadProof = useMutation({
    mutationFn: (file: File) => paymentsApi.uploadProof(file),
  })

  const recordPayment = useMutation({
    mutationFn: async () => {
      let proofPath: string | undefined
      if (proofFile) {
        const res = await paymentsApi.uploadProof(proofFile)
        proofPath = res.data.data.path
      }
      return paymentsApi.record({
        repaymentScheduleId: entry.id,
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

  const fmtDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })

  const inputClass =
    'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

  const isSubmitting = recordPayment.isPending || uploadProof.isPending

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border bg-card shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b px-5 py-4">
          <div>
            <p className="text-[15px] font-semibold">Record repayment</p>
            <p className="text-xs text-muted-foreground">
              Period {entry.periodNumber} · Due {fmtDate(entry.dueDate)}
              {instructions && ` · ${instructions.investorName}`}
            </p>
          </div>
          <button onClick={onClose} className="rounded-md p-1 hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Amount summary */}
        <div className="border-b bg-muted/30 px-5 py-3">
          <div className="flex items-baseline justify-between text-[13px]">
            <span className="text-muted-foreground">Expected amount</span>
            <span className="font-semibold tabular-nums">{formatCurrency(entry.expectedAmount, currency)}</span>
          </div>
          {entry.actualAmountPaid != null && entry.actualAmountPaid > 0 && (
            <>
              <div className="mt-1 flex items-baseline justify-between text-[13px]">
                <span className="text-muted-foreground">Already paid</span>
                <span className="font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(entry.actualAmountPaid, currency)}
                </span>
              </div>
              <div className="mt-1 flex items-baseline justify-between text-[13px]">
                <span className="text-muted-foreground">Remaining</span>
                <span className="font-semibold tabular-nums">
                  {formatCurrency(remaining, currency)}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Payment instructions (auto-populated) */}
        {instructions && investorMethods.length > 0 && (
          <div className="border-b px-5 py-4">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Payment instructions
              </p>
              <button
                type="button"
                onClick={() => setEditingDetails(!editingDetails)}
                className="flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/10"
              >
                {editingDetails ? <Check className="h-3 w-3" /> : <Pencil className="h-3 w-3" />}
                {editingDetails ? 'Done' : 'Edit'}
              </button>
            </div>

            {/* Method selector */}
            {investorMethods.length > 1 && (
              <div className="mb-3 flex flex-wrap gap-1.5">
                {investorMethods.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleMethodSelect(m)}
                    className={cn(
                      'rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors',
                      selectedMethodId === m.id
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'text-muted-foreground hover:border-foreground/20',
                    )}
                  >
                    {m.label || METHOD_LABELS[m.method]}
                    {m.isDefault && ' (default)'}
                  </button>
                ))}
              </div>
            )}

            {/* Method details */}
            {selectedInvestorMethod && !editingDetails && (
              <div className="rounded-lg border bg-muted/20 px-3.5 py-2.5 text-[13px]">
                <p className="font-medium">{METHOD_LABELS[selectedInvestorMethod.method]}</p>
                {selectedInvestorMethod.bankName && (
                  <p className="text-muted-foreground">Bank: {selectedInvestorMethod.bankName}</p>
                )}
                {selectedInvestorMethod.accountName && (
                  <p className="text-muted-foreground">Account name: {selectedInvestorMethod.accountName}</p>
                )}
                {selectedInvestorMethod.accountNumber && (
                  <p className="text-muted-foreground">Account number: {selectedInvestorMethod.accountNumber}</p>
                )}
                {selectedInvestorMethod.branchCode && (
                  <p className="text-muted-foreground">Branch: {selectedInvestorMethod.branchCode}</p>
                )}
                {selectedInvestorMethod.mobileProvider && (
                  <p className="text-muted-foreground">Provider: {selectedInvestorMethod.mobileProvider}</p>
                )}
              </div>
            )}

            {/* Editable details */}
            {editingDetails && (
              <div className="space-y-2.5">
                {(paymentMethod === 'BANK_TRANSFER' || paymentMethod === 'OTHER') && (
                  <>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-muted-foreground">Bank name</label>
                      <input
                        type="text"
                        value={editBankName}
                        onChange={(e) => setEditBankName(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-muted-foreground">Account name</label>
                      <input
                        type="text"
                        value={editAccountName}
                        onChange={(e) => setEditAccountName(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-muted-foreground">Account number</label>
                      <input
                        type="text"
                        value={editAccountNumber}
                        onChange={(e) => setEditAccountNumber(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </>
                )}
                {paymentMethod === 'MOBILE_MONEY' && (
                  <>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-muted-foreground">Mobile provider</label>
                      <input
                        type="text"
                        value={editMobileProvider}
                        onChange={(e) => setEditMobileProvider(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-muted-foreground">Account name</label>
                      <input
                        type="text"
                        value={editAccountName}
                        onChange={(e) => setEditAccountName(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-muted-foreground">Phone number</label>
                      <input
                        type="text"
                        value={editAccountNumber}
                        onChange={(e) => setEditAccountNumber(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* Form fields */}
        <div className="space-y-4 px-5 py-4">
          {/* Amount */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium">
              Amount <span className="text-destructive">*</span>
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              max={remaining > 0 ? remaining : undefined}
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              className={cn(inputClass, amountError && 'border-destructive')}
              placeholder="Enter payment amount"
            />
            {amountError && (
              <p className="text-[11px] text-destructive">{amountError}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Payment method (if no investor methods, show dropdown) */}
            {investorMethods.length === 0 && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium">
                  Payment method <span className="text-destructive">*</span>
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className={inputClass}
                >
                  {Object.entries(METHOD_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
            )}
            {/* Payment date */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium">
                Payment date <span className="text-destructive">*</span>
              </label>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          {/* Reference */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Transaction reference</label>
            <input
              type="text"
              value={paymentReference}
              onChange={(e) => setPaymentReference(e.target.value)}
              className={inputClass}
              placeholder="e.g. bank transaction ref"
            />
          </div>

          {/* Proof of payment upload */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Proof of payment</label>
            <input
              ref={fileInputRef}
              type="file"
              onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
              className="hidden"
              accept=".pdf,.jpg,.jpeg,.png,.gif,.doc,.docx"
            />
            {proofFile ? (
              <div className="flex items-center gap-2 rounded-md border bg-muted/20 px-3 py-2">
                <Upload className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="flex-1 truncate text-sm">{proofFile.name}</span>
                <button
                  type="button"
                  onClick={() => { setProofFile(null); if (fileInputRef.current) fileInputRef.current.value = '' }}
                  className="rounded p-0.5 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-dashed text-sm text-muted-foreground hover:border-primary hover:text-primary"
              >
                <Upload className="h-3.5 w-3.5" />
                Attach proof of payment
              </button>
            )}
          </div>
        </div>

        {/* Error */}
        {recordPayment.isError && (
          <div className="mx-5 mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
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
            disabled={isSubmitting || !!amountError || amount <= 0}
            className="h-9 rounded-md bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {isSubmitting ? 'Recording...' : 'Record payment'}
          </button>
        </div>
      </div>
    </div>
  )
}
