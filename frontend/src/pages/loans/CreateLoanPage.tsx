import { useState, useMemo, useDeferredValue } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { createLoanSchema, type CreateLoanFormData } from '@/schemas/loan.schema'
import { useCreateLoan } from '@/hooks/useLoans'
import { useLenders } from '@/hooks/useLenders'
import { useFieldVisibility } from '@mpofusindie/iam-react'
import { usersApi } from '@/api/users.api'
import { queryKeys } from '@/lib/query-keys'
import {
  calculateLoanPreview,
  convertRateToAnnual,
  type InterestModel,
  type RateFrequency,
  type LoanPreviewResult,
} from '@/lib/interest-calculator'
import { Check, ChevronLeft, Info } from 'lucide-react'
import { formatCurrency } from '@/lib/format'
import { formatDate } from '@/lib/date'
import { inputClassName } from '@/lib/styles'

// ── Constants ──

const INTEREST_MODELS = [
  {
    value: 'COMPOUNDED_BULLET' as const,
    label: 'Compounded Bullet',
    description: 'Interest compounds monthly. Full amount repaid at maturity.',
    icon: '\u2B21',
    iconBg: 'bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400',
  },
  {
    value: 'NON_COMPOUND_MONTHLY' as const,
    label: 'Non-Compound Monthly',
    description: 'Simple interest. Paid periodically with principal at maturity.',
    icon: '\u2248',
    iconBg: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400',
  },
  {
    value: 'NON_COMPOUND_BULLET' as const,
    label: 'Non-Compound Bullet',
    description: 'Simple interest. Entire amount repaid in one bullet payment.',
    icon: '\u2192',
    iconBg: 'bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400',
  },
]

const CURRENCIES = [
  { value: 'USD', label: 'USD \u2014 US Dollar' },
  { value: 'ZAR', label: 'ZAR \u2014 South African Rand' },
  { value: 'GBP', label: 'GBP \u2014 British Pound' },
  { value: 'EUR', label: 'EUR \u2014 Euro' },
  { value: 'ZWG', label: 'ZWG \u2014 Zimbabwe Gold' },
  { value: 'KES', label: 'KES \u2014 Kenyan Shilling' },
]

const STEPS = [
  { label: 'Lender & Model', subtitle: 'Step 1 of 3 \u2014 Lender & model' },
  { label: 'Loan Terms', subtitle: 'Step 2 of 3 \u2014 Loan terms' },
  { label: 'Review & Confirm', subtitle: 'Step 3 of 3 \u2014 Review & confirm' },
]

const inputClass = inputClassName

// ── Component ──

interface CreateLoanPageProps {
  onComplete?: () => void
}

export default function CreateLoanPage({ onComplete }: CreateLoanPageProps = {}) {
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const createLoan = useCreateLoan()
  const { data: lendersData, isLoading: lendersLoading } = useLenders({ size: 100 })
  const { data: usersData } = useQuery({
    queryKey: [...queryKeys.users.all, 'staff-list'],
    queryFn: () => usersApi.getAll({ page: 0, size: 100 }).then((res) => res.data),
  })

  const lenders = lendersData?.data ?? []
  const staffUsers = useMemo(
    () => (usersData?.data ?? []).filter((u) => u.role === 'OWNER' || u.role === 'STAFF'),
    [usersData],
  )

  const {
    register,
    handleSubmit,
    watch,
    control,
    trigger,
    formState: { errors },
  } = useForm<CreateLoanFormData>({
    resolver: zodResolver(createLoanSchema),
    defaultValues: {
      currency: 'USD',
      rateFrequency: 'PA',
    },
  })

  const watchAll = watch()
  const deferredWatch = useDeferredValue(watchAll)

  // ── Live calculator ──
  const preview = useMemo<LoanPreviewResult | null>(() => {
    const { interestModel, principalAmount, interestRate, rateFrequency, disbursementDate, maturityDate, repaymentPeriods } = deferredWatch
    if (!interestModel || !principalAmount || !interestRate || !disbursementDate || !maturityDate || !repaymentPeriods) return null
    try {
      return calculateLoanPreview({
        interestModel: interestModel as InterestModel,
        principal: principalAmount,
        rate: interestRate / 100,
        rateFrequency: (rateFrequency ?? 'PA') as RateFrequency,
        disbursementDate,
        maturityDate,
        repaymentPeriods,
      })
    } catch {
      return null
    }
  }, [deferredWatch.interestModel, deferredWatch.principalAmount, deferredWatch.interestRate, deferredWatch.rateFrequency, deferredWatch.disbursementDate, deferredWatch.maturityDate, deferredWatch.repaymentPeriods])

  const tenorDays = useMemo(() => {
    if (!watchAll.disbursementDate || !watchAll.maturityDate) return null
    const d1 = new Date(watchAll.disbursementDate)
    const d2 = new Date(watchAll.maturityDate)
    const days = Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24))
    return days > 0 ? days : null
  }, [watchAll.disbursementDate, watchAll.maturityDate])

  const tenorMonths = tenorDays ? (tenorDays / 30.4375).toFixed(2) : null

  // ── Step validation ──
  async function goNext() {
    if (step === 1) {
      const valid = await trigger(['investorId', 'interestModel', 'currency'])
      if (!valid) return
    } else if (step === 2) {
      const valid = await trigger(['principalAmount', 'interestRate', 'disbursementDate', 'maturityDate', 'repaymentPeriods'])
      if (!valid) return
    }
    setStep((s) => Math.min(s + 1, 3))
  }

  function goBack() {
    setStep((s) => Math.max(s - 1, 1))
  }

  // ── Submit ──
  const onSubmit = (data: CreateLoanFormData) => {
    const annualRate = convertRateToAnnual(data.interestRate / 100, (data.rateFrequency ?? 'PA') as RateFrequency)
    createLoan.mutate(
      {
        investorId: data.investorId,
        principalAmount: data.principalAmount,
        proceeds: data.principalAmount,
        currency: data.currency,
        interestRate: annualRate * 100,
        interestModel: data.interestModel,
        repaymentPeriods: data.repaymentPeriods,
        disbursementDate: data.disbursementDate,
        maturityDate: data.maturityDate,
        assignedOfficerId: data.assignedOfficerId || undefined,
        notes: data.notes || undefined,
      },
      {
        onSuccess: (response) => {
          if (onComplete) {
            onComplete()
          } else {
            navigate(`/loans/${response.data.data.id}`)
          }
        },
      },
    )
  }

  // ── Lookup helpers ──
  const selectedLender = lenders.find((i) => i.id === watchAll.investorId)
  const selectedOfficer = staffUsers.find((u) => u.id === watchAll.assignedOfficerId)
  const selectedModelConfig = INTEREST_MODELS.find((m) => m.value === watchAll.interestModel)
  const currency = watchAll.currency || 'USD'

  return (
    <div className="space-y-0">
      {/* Back link */}
      {!onComplete && (
        <Link
          to="/loans"
          className="mb-4 inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="mr-1 h-4 w-4" />
          Back to Loans
        </Link>
      )}

      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        {/* ── Header ── */}
        <div className="border-b px-6 pb-4 pt-5">
          <p className="text-lg font-semibold tracking-tight">New loan agreement</p>
          <p className="text-xs text-muted-foreground">{STEPS[step - 1].subtitle}</p>
        </div>

        {/* ── Step Bar ── */}
        <div className="flex items-center gap-0 border-b bg-card px-6 py-3.5">
          {STEPS.map((s, idx) => {
            const num = idx + 1
            const isDone = num < step
            const isCurrent = num === step
            return (
              <div key={num} className="flex flex-1 items-center gap-2">
                <div
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold transition-all ${
                    isDone
                      ? 'border border-emerald-100 bg-emerald-50 text-emerald-600 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-400'
                      : isCurrent
                        ? 'bg-primary text-primary-foreground shadow-[0_0_0_4px] shadow-primary/20'
                        : 'border border-input bg-muted text-muted-foreground'
                  }`}
                >
                  {isDone ? <Check className="h-3.5 w-3.5" /> : num}
                </div>
                <span
                  className={`text-[13px] font-medium transition-colors ${
                    isDone ? 'text-muted-foreground' : isCurrent ? 'font-semibold text-foreground' : 'text-muted-foreground'
                  }`}
                >
                  {s.label}
                </span>
                {idx < STEPS.length - 1 && (
                  <div
                    className={`mx-2 h-0.5 max-w-[40px] flex-1 transition-colors ${
                      isDone ? 'bg-emerald-500' : 'bg-border'
                    }`}
                  />
                )}
              </div>
            )
          })}
        </div>

        {/* ── Body ── */}
        <div onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); goNext() } }}>
          <div className="max-h-[60vh] overflow-y-auto p-6">
            {/* Step 1: Lender & Model */}
            {step === 1 && (
              <div className="space-y-5">
                {/* Lender select */}
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-muted-foreground">
                    Lender <span className="text-destructive">*</span>
                  </label>
                  <select {...register('investorId')} className={inputClass} disabled={lendersLoading}>
                    <option value="">
                      {lendersLoading ? 'Loading lenders...' : 'Search or select lender...'}
                    </option>
                    {lenders.map((inv) => (
                      <LenderOption key={inv.id} lender={inv} />
                    ))}
                  </select>
                  {errors.investorId && <p className="text-sm text-destructive">{errors.investorId.message}</p>}
                </div>

                {/* Interest model cards */}
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-muted-foreground">
                    Interest model <span className="text-destructive">*</span>
                  </label>
                  <Controller
                    control={control}
                    name="interestModel"
                    render={({ field }) => (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        {INTEREST_MODELS.map((model) => {
                          const selected = field.value === model.value
                          return (
                            <button
                              key={model.value}
                              type="button"
                              onClick={() => field.onChange(model.value)}
                              className={`cursor-pointer rounded-lg border p-4 text-left transition-all hover:-translate-y-px hover:border-primary ${
                                selected
                                  ? 'border-primary bg-primary/5'
                                  : 'border-input bg-muted/50 hover:bg-muted'
                              }`}
                            >
                              <div className={`mb-3 flex h-8 w-8 items-center justify-center rounded-lg text-base ${model.iconBg}`}>
                                {model.icon}
                              </div>
                              <p className="text-sm font-semibold">{model.label}</p>
                              <span className="mt-1 block text-[11.5px] leading-snug text-muted-foreground">
                                {model.description}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    )}
                  />
                  {errors.interestModel && <p className="text-sm text-destructive">{errors.interestModel.message}</p>}
                </div>

                {/* Currency */}
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-muted-foreground">
                    Currency <span className="text-destructive">*</span>
                  </label>
                  <select {...register('currency')} className={inputClass}>
                    {CURRENCIES.map((c) => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                  {errors.currency && <p className="text-sm text-destructive">{errors.currency.message}</p>}
                </div>
              </div>
            )}

            {/* Step 2: Loan Terms */}
            {step === 2 && (
              <div className="space-y-4">
                {/* Principal */}
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-muted-foreground">
                    Principal amount <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    {...register('principalAmount', { valueAsNumber: true })}
                    className={inputClass}
                    placeholder="0.00"
                  />
                  {errors.principalAmount && <p className="text-sm text-destructive">{errors.principalAmount.message}</p>}
                </div>

                {/* Interest Rate */}
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-muted-foreground">
                    Interest rate <span className="text-destructive">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
                      <input
                        type="number"
                        step="0.01"
                        {...register('interestRate', { valueAsNumber: true })}
                        className={`${inputClass} pl-7`}
                        placeholder="0.00"
                      />
                    </div>
                    <select {...register('rateFrequency')} className={inputClass}>
                      <option value="PA">per annum</option>
                      <option value="PM">per month</option>
                    </select>
                  </div>
                  {errors.interestRate && <p className="text-sm text-destructive">{errors.interestRate.message}</p>}
                </div>

                {/* Dates */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-muted-foreground">
                      Disbursement date <span className="text-destructive">*</span>
                    </label>
                    <input type="date" {...register('disbursementDate')} className={inputClass} />
                    {errors.disbursementDate && <p className="text-sm text-destructive">{errors.disbursementDate.message}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-muted-foreground">
                      Maturity date <span className="text-destructive">*</span>
                    </label>
                    <input type="date" {...register('maturityDate')} className={inputClass} />
                    {errors.maturityDate && <p className="text-sm text-destructive">{errors.maturityDate.message}</p>}
                  </div>
                </div>

                {/* Periods & Tenor */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-muted-foreground">
                      Repayment periods <span className="text-destructive">*</span>
                    </label>
                    <input
                      type="number"
                      {...register('repaymentPeriods', { valueAsNumber: true })}
                      className={inputClass}
                      placeholder="12"
                    />
                    {errors.repaymentPeriods && <p className="text-sm text-destructive">{errors.repaymentPeriods.message}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-muted-foreground">
                      Tenor (months) <span className="text-[11px] text-muted-foreground">auto</span>
                    </label>
                    <input type="text" readOnly value={tenorMonths ?? '\u2014'} className={`${inputClass} cursor-default text-muted-foreground`} />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-muted-foreground">
                      Tenor (days) <span className="text-[11px] text-muted-foreground">auto</span>
                    </label>
                    <input type="text" readOnly value={tenorDays ?? '\u2014'} className={`${inputClass} cursor-default text-muted-foreground`} />
                  </div>
                </div>

                {/* Assigned officer */}
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-muted-foreground">Assigned loan officer</label>
                  <select {...register('assignedOfficerId')} className={inputClass}>
                    <option value="">Unassigned</option>
                    {staffUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.firstName} {u.lastName}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Notes */}
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-muted-foreground">Notes</label>
                  <textarea
                    rows={3}
                    {...register('notes')}
                    className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    placeholder="Any additional context about this loan agreement..."
                  />
                </div>

                {/* Live calculator */}
                {preview && (
                  <div className="rounded-lg border bg-muted/30 p-4">
                    <div className="mb-4 flex items-center gap-2">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Live calculator</span>
                    </div>
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                      <div>
                        <p className="text-xs text-muted-foreground">Total interest</p>
                        <p className="text-base font-semibold tracking-tight">
                          {formatCurrency(preview.loanCost.totalInterest, currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Maturity amount</p>
                        <p className="text-base font-semibold tracking-tight text-primary">
                          {formatCurrency(preview.loanCost.maturityAmount, currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Periodic repayment</p>
                        <p className="text-base font-semibold tracking-tight">
                          {watchAll.interestModel === 'NON_COMPOUND_BULLET'
                            ? 'Bullet'
                            : formatCurrency(preview.loanCost.monthlyRepayment, currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Effective rate</p>
                        <p className="text-base font-semibold tracking-tight">
                          {(preview.loanCost.effectiveAnnualRate * 100).toFixed(2)}%
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Step 3: Review & Confirm */}
            {step === 3 && (
              <div className="space-y-5">
                {/* Info banner */}
                <div className="flex items-start gap-2 rounded-md border border-primary/30 bg-primary/5 p-3 text-[13px] text-primary">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  Review all details carefully. Once created, loan terms cannot be changed without an audit record.
                </div>

                {/* Review grid */}
                <div className="grid grid-cols-2 gap-3">
                  <ReviewField label="Lender" value={selectedLender ? `${selectedLender.firstName} ${selectedLender.surname}` : '\u2014'} />
                  <ReviewField label="Interest model" value={selectedModelConfig?.label ?? '\u2014'} />
                  <ReviewField
                    label="Principal amount"
                    value={watchAll.principalAmount ? formatCurrency(watchAll.principalAmount, currency) : '\u2014'}
                  />
                  <ReviewField
                    label="Maturity amount"
                    value={preview ? formatCurrency(preview.loanCost.maturityAmount, currency) : '\u2014'}
                    highlight
                  />
                  <ReviewField label="Disbursement date" value={formatDate(watchAll.disbursementDate)} />
                  <ReviewField label="Maturity date" value={formatDate(watchAll.maturityDate)} />
                  <ReviewField label="Repayment periods" value={watchAll.repaymentPeriods?.toString() ?? '\u2014'} />
                  <ReviewField label="Assigned officer" value={selectedOfficer ? `${selectedOfficer.firstName} ${selectedOfficer.lastName}` : 'Unassigned'} />
                </div>

                {/* Schedule table */}
                {preview && preview.schedule.length > 0 && (
                  <div className="overflow-hidden rounded-lg border">
                    <div className="flex items-center justify-between border-b bg-muted/50 px-4 py-3">
                      <span className="text-[13px] font-semibold text-muted-foreground">Repayment schedule</span>
                      <span className="text-xs text-muted-foreground">
                        {preview.schedule.length} payment{preview.schedule.length !== 1 ? 's' : ''}
                      </span>
                    </div>
                    <div className="max-h-[240px] overflow-auto">
                      <table className="w-full text-[13px]">
                        <thead>
                          <tr className="sticky top-0 z-10 border-b bg-muted">
                            <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground" style={{ width: 40 }}>#</th>
                            <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Due date</th>
                            <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Amount</th>
                            <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Balance</th>
                            <th className="px-4 py-2.5 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground" style={{ width: 70 }}>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {preview.schedule.map((entry) => (
                            <tr
                              key={entry.periodNumber}
                              className={`border-b last:border-0 ${entry.isFinalPeriod ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400' : ''}`}
                            >
                              <td className="px-4 py-2.5">{entry.periodNumber}</td>
                              <td className="px-4 py-2.5">{formatDate(entry.dueDate)}</td>
                              <td className="px-4 py-2.5 text-right tabular-nums">{formatCurrency(entry.amountDue, currency)}</td>
                              <td className="px-4 py-2.5 text-right tabular-nums">{formatCurrency(Math.max(0, entry.outstandingBalance), currency)}</td>
                              <td className="px-4 py-2.5 text-center text-[11px] text-muted-foreground">Pending</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ── Footer ── */}
          <div className="flex items-center justify-between border-t bg-card px-6 py-4">
            <div>
              {step > 1 && (
                <button type="button" onClick={goBack} className="inline-flex h-9 items-center rounded-md px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
                  ← Back
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              {!onComplete && (
                <Link
                  to="/loans"
                  className="inline-flex h-9 items-center rounded-md px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  Cancel
                </Link>
              )}
              {step < 3 ? (
                <button
                  type="button"
                  onClick={goNext}
                  className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                >
                  Next →
                </button>
              ) : (
                <button
                  type="button"
                  disabled={createLoan.isPending}
                  onClick={handleSubmit(onSubmit)}
                  className="inline-flex h-9 items-center rounded-md bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {createLoan.isPending ? 'Creating...' : 'Create loan'}
                </button>
              )}
            </div>
          </div>

          {createLoan.isError && (
            <div className="border-t border-red-200 bg-red-50 px-6 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
              {(createLoan.error as any)?.response?.data?.message ?? 'Failed to create loan. Please try again.'}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Review field component ──

function ReviewField({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div
      className={`rounded-md border p-3 ${
        highlight
          ? 'border-primary/30 bg-primary/5'
          : 'border-input bg-muted/50'
      }`}
    >
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`mt-0.5 font-semibold ${highlight ? 'text-xl tracking-tight text-primary' : 'text-[15px]'}`}>
        {value}
      </p>
    </div>
  )
}

function LenderOption({ lender }: { lender: any }) {
  const { state: firstVis } = useFieldVisibility('lenders', 'firstName')
  const { state: surnameVis } = useFieldVisibility('lenders', 'surname')

  const nameVisible = firstVis !== 'hidden' || surnameVis !== 'hidden'
  const code = lender.lenderCode || lender.id.slice(0, 8)

  if (!nameVisible) {
    return <option value={lender.id}>{code}</option>
  }

  const first = firstVis !== 'hidden' ? (lender.firstName || '') : ''
  const last = surnameVis !== 'hidden' ? (lender.surname || '') : ''
  const name = `${first} ${last}`.trim()

  return (
    <option value={lender.id}>
      {name ? `${name} — ${code}` : code}
    </option>
  )
}
