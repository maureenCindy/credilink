import { useState, useMemo, useDeferredValue, useEffect } from 'react'
import { toast } from 'sonner'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { createLoanSchema, type CreateLoanFormData } from '@/schemas/loan.schema'
import { useCreateLoan } from '@/hooks/useLoans'
import { useLenders } from '@/hooks/useLenders'
import { useFieldVisibility } from '@mpofusindie/iam-react'
import { useActiveLoanProducts } from '@/hooks/useLoanProducts'
import { useActivePortfolio, usePortfolioCurrency } from '@/stores/portfolio.store'
import { usersApi } from '@/api/users.api'
import { queryKeys } from '@/lib/query-keys'
import { Check, ChevronLeft, Info, Wallet } from 'lucide-react'
import { formatCurrency } from '@/lib/format'
import apiClient from '@/api/client'
import { formatDate } from '@/lib/date'
import { inputClassName } from '@/lib/styles'
import { cn } from '@/lib/utils'
import type { LoanProduct, PaymentFrequency } from '@/types/loan-product.types'

const STEPS = [
  { label: 'Lender', subtitle: 'Step 1 of 4 — Select lender' },
  { label: 'Loan Terms', subtitle: 'Step 2 of 4 — Configure loan terms' },
  { label: 'Assignment', subtitle: 'Step 3 of 4 — Assign & notes' },
  { label: 'Review', subtitle: 'Step 4 of 4 — Review & confirm' },
]

const INTEREST_METHODS = [
  { value: 'SIMPLE' as const, label: 'Simple Interest' },
  { value: 'COMPOUND' as const, label: 'Compound Interest' },
]
const COMPOUNDING_OPTIONS = [
  { value: 'MONTHLY' as const, label: 'Monthly' },
  { value: 'QUARTERLY' as const, label: 'Quarterly' },
  { value: 'YEARLY' as const, label: 'Yearly' },
]
const FREQUENCY_OPTIONS: { value: PaymentFrequency; label: string; monthsPerPeriod: number }[] = [
  { value: 'WEEKLY', label: 'Weekly', monthsPerPeriod: 1 / 4.33 },
  { value: 'BI_WEEKLY', label: 'Bi-Weekly', monthsPerPeriod: 1 / 2.17 },
  { value: 'MONTHLY', label: 'Monthly', monthsPerPeriod: 1 },
  { value: 'QUARTERLY', label: 'Quarterly', monthsPerPeriod: 3 },
  { value: 'SEMI_ANNUALLY', label: 'Semi-Annually', monthsPerPeriod: 6 },
  { value: 'ANNUALLY', label: 'Annually', monthsPerPeriod: 12 },
  { value: 'BULLET', label: 'Bullet (Single Payment)', monthsPerPeriod: 0 },
]
const PRINCIPAL_TYPES = [
  { value: 'AMORTIZED' as const, label: 'Amortized (equal payments)' },
  { value: 'EQUAL_PRINCIPAL' as const, label: 'Equal Principal (declining payments)' },
  { value: 'BULLET' as const, label: 'Bullet (all at maturity)' },
  { value: 'INTEREST_ONLY' as const, label: 'Interest Only (principal at end)' },
]

function calcPeriods(tenorMonths: number | undefined, frequency: string | undefined): number | null {
  if (!tenorMonths || !frequency) return null
  if (frequency === 'BULLET') return 1
  const freq = FREQUENCY_OPTIONS.find((f) => f.value === frequency)
  if (!freq || freq.monthsPerPeriod === 0) return 1
  return Math.max(1, Math.round(tenorMonths / freq.monthsPerPeriod))
}

const inputClass = inputClassName

interface CreateLoanPageProps {
  onComplete?: () => void
}

export default function CreateLoanPage({ onComplete }: CreateLoanPageProps = {}) {
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const portfolioCurrency = usePortfolioCurrency()
  const portfolio = useActivePortfolio()
  const { data: loanProducts } = useActiveLoanProducts(portfolio?.id)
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
    register, handleSubmit, watch, control, trigger, setValue, formState: { errors },
  } = useForm<CreateLoanFormData>({
    resolver: zodResolver(createLoanSchema),
    defaultValues: { currency: portfolioCurrency, rateFrequency: 'PA' },
  })

  const watchAll = watch()
  const selectedProduct = loanProducts?.find((p) => p.id === watchAll.loanProductId)
  const computedPeriods = calcPeriods(watchAll.tenorMonths, watchAll.paymentFrequency)
  const currency = watchAll.currency || portfolioCurrency

  // Affordability check
  const { data: affordability } = useQuery({
    queryKey: ['affordability', portfolio?.id],
    queryFn: () => apiClient.get(`/portfolios/${portfolio!.id}/affordability`).then((r) => r.data.data),
    enabled: !!portfolio?.id,
  })

  // Real-time product bounds validation
  const boundsErrors = useMemo(() => {
    if (!selectedProduct) return []
    const errs: string[] = []
    const rate = watchAll.interestRate
    const principal = watchAll.principalAmount
    const tenor = watchAll.tenorMonths
    if (rate != null) {
      if (selectedProduct.minRate && rate < parseFloat(selectedProduct.minRate)) errs.push('rate-low')
      if (selectedProduct.maxRate && rate > parseFloat(selectedProduct.maxRate)) errs.push('rate-high')
    }
    if (principal != null) {
      if (selectedProduct.minPrincipal && principal < parseFloat(selectedProduct.minPrincipal)) errs.push('principal-low')
      if (selectedProduct.maxPrincipal && principal > parseFloat(selectedProduct.maxPrincipal)) errs.push('principal-high')
    }
    if (tenor != null) {
      if (selectedProduct.minTenor && tenor < selectedProduct.minTenor) errs.push('tenor-low')
      if (selectedProduct.maxTenor && tenor > selectedProduct.maxTenor) errs.push('tenor-high')
    }
    return errs
  }, [selectedProduct, watchAll.interestRate, watchAll.principalAmount, watchAll.tenorMonths])

  const hasBoundsError = boundsErrors.length > 0

  // Available frequencies — filtered by product if selected
  const availableFrequencies = selectedProduct
    ? FREQUENCY_OPTIONS.filter((f) => selectedProduct.allowedPaymentFrequencies.includes(f.value))
    : FREQUENCY_OPTIONS

  // When product is selected, pre-fill fields
  const applyProduct = (product: LoanProduct) => {
    setValue('loanProductId', product.id)
    if (product.interestMethod) setValue('interestMethod', product.interestMethod)
    if (product.compoundingFrequency) setValue('compoundingFrequency', product.compoundingFrequency)
    if (product.rateFrequency) setValue('rateFrequency', product.rateFrequency as 'PA' | 'PM')
    if (product.defaultPaymentFrequency) setValue('paymentFrequency', product.defaultPaymentFrequency)
    if (product.principalPaymentType) setValue('principalPaymentType', product.principalPaymentType)
    if (product.defaultRate) setValue('interestRate', parseFloat(product.defaultRate))
    if (product.defaultTenor) setValue('tenorMonths', product.defaultTenor)
  }

  const clearProduct = () => {
    setValue('loanProductId', undefined)
  }

  // Step validation
  async function goNext() {
    if (step === 1) {
      const valid = await trigger(['lenderId'])
      if (!valid) return
    } else if (step === 2) {
      const valid = await trigger(['principalAmount', 'interestRate', 'tenorMonths', 'interestMethod', 'paymentFrequency', 'principalPaymentType'])
      if (!valid) return
    }
    setStep((s) => Math.min(s + 1, 4))
  }

  function goBack() {
    setStep((s) => Math.max(s - 1, 1))
  }

  // Submit
  const onSubmit = (data: CreateLoanFormData) => {
    if (isNaN(data.principalAmount)) {
      toast.error('Please enter a valid principal amount')
      return
    }
    const periods = calcPeriods(data.tenorMonths, data.paymentFrequency)
    createLoan.mutate(
      {
        lenderId: data.lenderId,
        loanProductId: data.loanProductId || undefined,
        principalAmount: data.principalAmount,
        proceeds: data.principalAmount,
        currency: data.currency,
        interestRate: data.interestRate,
        interestMethod: data.interestMethod,
        compoundingFrequency: data.compoundingFrequency,
        rateFrequency: data.rateFrequency,
        paymentFrequency: data.paymentFrequency,
        principalPaymentType: data.principalPaymentType,
        tenorMonths: data.tenorMonths,
        repaymentPeriods: periods ?? undefined,
        assignedRole: data.assignedRole || undefined,
        assignedOfficerId: data.assignedOfficerId || undefined,
        notes: data.notes || undefined,
      },
      {
        onSuccess: (response) => {
          if (onComplete) onComplete()
          else navigate(`/loans/${response.data.data.id}`)
        },
      },
    )
  }

  // Lookup helpers
  const selectedLender = lenders.find((i) => i.id === watchAll.lenderId)
  const selectedOfficer = staffUsers.find((u) => u.id === watchAll.assignedOfficerId)

  return (
    <div className="space-y-0">
      {!onComplete && (
        <Link to="/loans" className="mb-4 inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="mr-1 h-4 w-4" /> Back to Loans
        </Link>
      )}

      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        {/* Header */}
        <div className="border-b px-6 pb-4 pt-5">
          <p className="text-lg font-semibold tracking-tight">New loan agreement</p>
          <p className="text-xs text-muted-foreground">{STEPS[step - 1].subtitle}</p>
        </div>

        {/* Step Bar */}
        <div className="flex items-center gap-0 border-b bg-card px-6 py-3.5">
          {STEPS.map((s, idx) => {
            const num = idx + 1
            const isDone = num < step
            const isCurrent = num === step
            return (
              <div key={num} className="flex flex-1 items-center gap-2">
                <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold transition-all ${isDone ? 'border border-emerald-100 bg-emerald-50 text-emerald-600 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-400' : isCurrent ? 'bg-primary text-primary-foreground shadow-[0_0_0_4px] shadow-primary/20' : 'border border-input bg-muted text-muted-foreground'}`}>
                  {isDone ? <Check className="h-3.5 w-3.5" /> : num}
                </div>
                <span className={`text-[13px] font-medium transition-colors ${isDone ? 'text-muted-foreground' : isCurrent ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>
                  {s.label}
                </span>
                {idx < STEPS.length - 1 && (
                  <div className={`mx-2 h-0.5 max-w-[40px] flex-1 transition-colors ${isDone ? 'bg-emerald-500' : 'bg-border'}`} />
                )}
              </div>
            )
          })}
        </div>

        {/* Body */}
        <div onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); goNext() } }}>
          <div className="max-h-[60vh] overflow-y-auto p-6">

            {/* ── Step 1: Lender ── */}
            {step === 1 && (
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-muted-foreground">
                    Lender <span className="text-destructive">*</span>
                  </label>
                  <select {...register('lenderId')} className={inputClass} disabled={lendersLoading}>
                    <option value="">{lendersLoading ? 'Loading lenders...' : 'Select lender...'}</option>
                    {lenders.map((inv) => <LenderOption key={inv.id} lender={inv} />)}
                  </select>
                  {errors.lenderId && <p className="text-sm text-destructive">{errors.lenderId.message}</p>}
                </div>
                <input type="hidden" {...register('currency')} />
              </div>
            )}

            {/* ── Step 2: Loan Terms ── */}
            {step === 2 && (
              <div className="space-y-5">
                {/* Product template selector */}
                {loanProducts && loanProducts.length > 0 && (
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-muted-foreground">
                      Use template <span className="text-muted-foreground/50">(optional)</span>
                    </label>
                    <select
                      value={watchAll.loanProductId ?? ''}
                      onChange={(e) => {
                        const product = loanProducts.find((p) => p.id === e.target.value)
                        if (product) applyProduct(product)
                        else clearProduct()
                      }}
                      className={inputClass}
                    >
                      <option value="">Manual configuration</option>
                      {loanProducts.map((p) => (
                        <option key={p.id} value={p.id}>{p.name} — {p.interestMethod.toLowerCase()}, {p.defaultPaymentFrequency.replace(/_/g, ' ').toLowerCase()}</option>
                      ))}
                    </select>
                    {selectedProduct && (
                      <p className="text-xs text-muted-foreground">
                        {selectedProduct.interestMethod.toLowerCase()} · {selectedProduct.principalPaymentType.replace(/_/g, ' ').toLowerCase()}
                        {selectedProduct.defaultRate && ` · ${selectedProduct.defaultRate}% ${selectedProduct.rateFrequency}`}
                        {selectedProduct.minPrincipal && selectedProduct.maxPrincipal && ` · ${selectedProduct.minPrincipal}–${selectedProduct.maxPrincipal} principal`}
                      </p>
                    )}
                  </div>
                )}

                {/* Interest configuration */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-muted-foreground">Interest Method <span className="text-destructive">*</span></label>
                    <select {...register('interestMethod')} className={inputClass}>
                      <option value="">Select...</option>
                      {INTEREST_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                    </select>
                    {errors.interestMethod && <p className="text-sm text-destructive">{errors.interestMethod.message}</p>}
                  </div>
                  {watchAll.interestMethod === 'COMPOUND' && (
                    <div className="space-y-1.5">
                      <label className="text-[13px] font-medium text-muted-foreground">Compounding</label>
                      <select {...register('compoundingFrequency')} className={inputClass}>
                        {COMPOUNDING_OPTIONS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                      </select>
                    </div>
                  )}
                </div>

                {/* Rate */}
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-muted-foreground">Interest Rate <span className="text-destructive">*</span></label>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
                      <input type="number" step="0.01" {...register('interestRate', { valueAsNumber: true })} className={cn(inputClass, 'pl-7')} placeholder="0.00" />
                    </div>
                    <select {...register('rateFrequency')} className={inputClass}>
                      <option value="PA">Per Annum (PA)</option>
                      <option value="PM">Per Month (PM)</option>
                    </select>
                  </div>
                  {selectedProduct?.minRate && selectedProduct?.maxRate && (
                    <p className="text-xs text-muted-foreground">{selectedProduct.minRate}–{selectedProduct.maxRate}% {selectedProduct.rateFrequency} allowed</p>
                  )}
                  {selectedProduct && watchAll.interestRate != null && (
                    (selectedProduct.minRate && watchAll.interestRate < parseFloat(selectedProduct.minRate))
                      ? <p className="text-xs text-destructive">Below minimum rate of {selectedProduct.minRate}%</p>
                      : (selectedProduct.maxRate && watchAll.interestRate > parseFloat(selectedProduct.maxRate))
                        ? <p className="text-xs text-destructive">Exceeds maximum rate of {selectedProduct.maxRate}%</p>
                        : null
                  )}
                  {errors.interestRate && <p className="text-sm text-destructive">{errors.interestRate.message}</p>}
                </div>

                {/* Repayment config */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-muted-foreground">Payment Frequency <span className="text-destructive">*</span></label>
                    <select {...register('paymentFrequency')} className={inputClass}>
                      <option value="">Select...</option>
                      {availableFrequencies.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                    </select>
                    {errors.paymentFrequency && <p className="text-sm text-destructive">{errors.paymentFrequency.message}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-muted-foreground">Principal Payment Type <span className="text-destructive">*</span></label>
                    <select {...register('principalPaymentType')} className={inputClass}>
                      <option value="">Select...</option>
                      {PRINCIPAL_TYPES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                    </select>
                    {errors.principalPaymentType && <p className="text-sm text-destructive">{errors.principalPaymentType.message}</p>}
                  </div>
                </div>

                {/* Principal + Tenor */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-muted-foreground">Principal Amount <span className="text-destructive">*</span></label>
                    <input type="number" step="0.01" {...register('principalAmount', { valueAsNumber: true })} className={inputClass} placeholder="0.00" />
                    {selectedProduct?.minPrincipal && selectedProduct?.maxPrincipal && (
                      <p className="text-xs text-muted-foreground">{formatCurrency(selectedProduct.minPrincipal, currency, 0)} – {formatCurrency(selectedProduct.maxPrincipal, currency, 0)} allowed</p>
                    )}
                    {selectedProduct && watchAll.principalAmount != null && (
                      (selectedProduct.minPrincipal && watchAll.principalAmount < parseFloat(selectedProduct.minPrincipal))
                        ? <p className="text-xs text-destructive">Below minimum of {formatCurrency(selectedProduct.minPrincipal, currency, 0)}</p>
                        : (selectedProduct.maxPrincipal && watchAll.principalAmount > parseFloat(selectedProduct.maxPrincipal))
                          ? <p className="text-xs text-destructive">Exceeds maximum of {formatCurrency(selectedProduct.maxPrincipal, currency, 0)}</p>
                          : null
                    )}
                    {errors.principalAmount && <p className="text-sm text-destructive">{errors.principalAmount.message}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-muted-foreground">Loan Term (months) <span className="text-destructive">*</span></label>
                    <input type="number" {...register('tenorMonths', { valueAsNumber: true })} className={inputClass} placeholder="12" />
                    {selectedProduct?.minTenor && selectedProduct?.maxTenor && (
                      <p className="text-xs text-muted-foreground">{selectedProduct.minTenor}–{selectedProduct.maxTenor} months allowed</p>
                    )}
                    {selectedProduct && watchAll.tenorMonths != null && (
                      (selectedProduct.minTenor && watchAll.tenorMonths < selectedProduct.minTenor)
                        ? <p className="text-xs text-destructive">Below minimum of {selectedProduct.minTenor} months</p>
                        : (selectedProduct.maxTenor && watchAll.tenorMonths > selectedProduct.maxTenor)
                          ? <p className="text-xs text-destructive">Exceeds maximum of {selectedProduct.maxTenor} months</p>
                          : null
                    )}
                    {computedPeriods && watchAll.paymentFrequency && (
                      <p className="text-xs text-muted-foreground">
                        → {computedPeriods} {watchAll.paymentFrequency === 'BULLET' ? 'payment' : `${watchAll.paymentFrequency.replace(/_/g, ' ').toLowerCase()} payments`}
                      </p>
                    )}
                    {errors.tenorMonths && <p className="text-sm text-destructive">{errors.tenorMonths.message}</p>}
                  </div>
                </div>

                {/* Affordability check */}
                {affordability?.isProfileConfigured && (() => {
                  const allocIncome = parseFloat(affordability.allocatedIncome ?? '0')
                  const existing = parseFloat(affordability.existingMonthlyRepayments ?? '0')
                  const maxSafe = parseFloat(affordability.maxSafeInstalment ?? '0')
                  const remaining = parseFloat(affordability.remainingCapacity ?? '0')
                  const dti = allocIncome > 0 ? (existing / allocIncome) * 100 : 0
                  const capacityUsed = maxSafe > 0 ? (existing / maxSafe) * 100 : 0
                  return (
                    <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
                      <div className="flex items-center gap-2">
                        <Wallet className="h-4 w-4 text-muted-foreground" />
                        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Affordability</span>
                      </div>
                      {affordability.conversionWarning && (
                        <p className="text-xs text-amber-600 dark:text-amber-400">{affordability.conversionWarning}</p>
                      )}
                      <div className="grid grid-cols-3 gap-3 text-center">
                        <div>
                          <p className="text-[11px] text-muted-foreground">Remaining Capacity</p>
                          <p className={cn('text-sm font-semibold', remaining > 0 ? 'text-emerald-600' : 'text-red-600')}>
                            {formatCurrency(remaining, currency, 0)}/mo
                          </p>
                          <p className="text-[10px] text-muted-foreground">{(100 - capacityUsed).toFixed(0)}% available</p>
                        </div>
                        <div>
                          <p className="text-[11px] text-muted-foreground">Current Repayments</p>
                          <p className="text-sm font-semibold">{formatCurrency(existing, currency, 0)}/mo</p>
                          <p className={cn('text-[10px] font-medium', dti <= 30 ? 'text-emerald-600' : dti <= 50 ? 'text-amber-600' : 'text-red-600')}>
                            DTI: {dti.toFixed(1)}%
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-muted-foreground">Max Safe Instalment</p>
                          <p className="text-sm font-semibold">{formatCurrency(maxSafe, currency, 0)}/mo</p>
                          <p className="text-[10px] text-muted-foreground">{parseFloat(affordability.safeInstallmentRatio ?? '0.25') * 100}% of disposable</p>
                        </div>
                      </div>
                      {/* Capacity bar */}
                      <div>
                        <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1">
                          <span>Capacity used</span>
                          <span className={cn('font-medium', capacityUsed <= 60 ? 'text-emerald-600' : capacityUsed <= 85 ? 'text-amber-600' : 'text-red-600')}>{capacityUsed.toFixed(0)}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-muted">
                          <div className={cn('h-1.5 rounded-full transition-all', capacityUsed <= 60 ? 'bg-emerald-500' : capacityUsed <= 85 ? 'bg-amber-500' : 'bg-red-500')} style={{ width: `${Math.min(100, capacityUsed)}%` }} />
                        </div>
                      </div>
                    </div>
                  )
                })()}
              </div>
            )}

            {/* ── Step 3: Assignment & Notes ── */}
            {step === 3 && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-muted-foreground">Assign role</label>
                  <select {...register('assignedRole')} className={inputClass}>
                    <option value="">Select role...</option>
                    <option value="Admin">Admin</option>
                    <option value="Finance">Finance</option>
                    <option value="Loan Officer">Loan Officer</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-muted-foreground">Assign user <span className="text-muted-foreground/50">(optional)</span></label>
                  <select {...register('assignedOfficerId')} className={inputClass}>
                    <option value="">Unassigned — role members can claim</option>
                    {staffUsers.map((u) => <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-muted-foreground">Notes</label>
                  <textarea rows={3} {...register('notes')} className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" placeholder="Any additional context..." />
                </div>
              </div>
            )}

            {/* ── Step 4: Review & Confirm ── */}
            {step === 4 && (
              <div className="space-y-5">
                <div className="flex items-start gap-2 rounded-md border border-primary/30 bg-primary/5 p-3 text-[13px] text-primary">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  Review all details carefully. Once created, loan terms cannot be changed without an audit record.
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <ReviewField label="Lender" value={selectedLender ? `${selectedLender.firstName} ${selectedLender.surname}` : '—'} />
                  {selectedProduct && <ReviewField label="Product" value={selectedProduct.name} />}
                  <ReviewField label="Interest" value={`${watchAll.interestMethod?.toLowerCase() ?? '—'}${watchAll.compoundingFrequency ? ` (${watchAll.compoundingFrequency.toLowerCase()})` : ''}`} />
                  <ReviewField label="Rate" value={watchAll.interestRate != null ? `${watchAll.interestRate}% ${watchAll.rateFrequency}` : '—'} />
                  <ReviewField label="Principal" value={watchAll.principalAmount ? formatCurrency(watchAll.principalAmount, currency) : '—'} />
                  <ReviewField label="Loan Term" value={watchAll.tenorMonths ? `${watchAll.tenorMonths} months` : '—'} />
                  <ReviewField label="Payment Frequency" value={watchAll.paymentFrequency?.replace(/_/g, ' ') ?? '—'} />
                  <ReviewField label="Principal Type" value={watchAll.principalPaymentType?.replace(/_/g, ' ') ?? '—'} />
                  {computedPeriods && <ReviewField label="Total Payments" value={`${computedPeriods}`} />}
                  <ReviewField label="Assigned Role" value={watchAll.assignedRole || 'None'} />
                  <ReviewField label="Assigned User" value={selectedOfficer ? `${selectedOfficer.firstName} ${selectedOfficer.lastName}` : 'Unassigned'} />
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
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
                <Link to="/loans" className="inline-flex h-9 items-center rounded-md px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
                  Cancel
                </Link>
              )}
              {step < 4 ? (
                <button type="button" onClick={goNext} disabled={step === 2 && hasBoundsError} className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed">
                  Next →
                </button>
              ) : (
                <button type="button" disabled={createLoan.isPending} onClick={handleSubmit(onSubmit)} className="inline-flex h-9 items-center rounded-md bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50">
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

function ReviewField({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`rounded-md border p-3 ${highlight ? 'border-primary/30 bg-primary/5' : 'border-input bg-muted/50'}`}>
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`mt-0.5 font-semibold ${highlight ? 'text-xl tracking-tight text-primary' : 'text-[15px]'}`}>{value}</p>
    </div>
  )
}

function LenderOption({ lender }: { lender: any }) {
  const { state: firstVis } = useFieldVisibility('lenders', 'firstName')
  const { state: surnameVis } = useFieldVisibility('lenders', 'surname')
  const nameVisible = firstVis !== 'hidden' || surnameVis !== 'hidden'
  const code = lender.lenderCode || lender.id.slice(0, 8)
  if (!nameVisible) return <option value={lender.id}>{code}</option>
  const first = firstVis !== 'hidden' ? (lender.firstName || '') : ''
  const last = surnameVis !== 'hidden' ? (lender.surname || '') : ''
  const name = `${first} ${last}`.trim()
  return <option value={lender.id}>{name ? `${name} — ${code}` : code}</option>
}
