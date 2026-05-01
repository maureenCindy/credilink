import { useEffect, useState, useMemo } from 'react'
import { toast } from 'sonner'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { createLoanSchema, type CreateLoanFormData } from '@/schemas/loan.schema'
import { useCreateLoan, useLoan, useUpdateDraftLoan } from '@/hooks/useLoans'
import { useLenders } from '@/hooks/useLenders'
import { useFieldVisibility } from '@mpofusindie/iam-react'
import { useActiveLoanProducts } from '@/hooks/useLoanProducts'
import { useActivePortfolio, usePortfolioCurrency } from '@/stores/portfolio.store'
import { usePermissions } from '@/providers/PermissionProvider'
import { getErrorMessage } from '@/lib/api-error'
import apiClient from '@/api/client'
import type { PaginatedResponse } from '@/types/api.types'
import { Check, ChevronLeft, Info } from 'lucide-react'
import { formatCurrency } from '@/lib/format'
import { inputClassName } from '@/lib/styles'
import { cn } from '@/lib/utils'
import type { LoanProduct, PaymentFrequency } from '@/types/loan-product.types'
import type { InterestMethod, CompoundingFrequency, PrincipalPaymentType } from '@/types/loan-product.types'

/**
 * Empty input → undefined for `register({ setValueAs })`. Without this, react-hook-form's
 * `valueAsNumber: true` coerces empty strings to 0 (because `Number('') === 0`), which
 * (a) shows "0" sneaking back into the UI when the user clears a field, and
 * (b) passes Zod's `.positive()` check vacuously — the user thinks they cleared the field
 * but the form thinks they entered 0.
 */
function emptyToUndef(v: unknown): number | undefined {
  if (v === '' || v == null) return undefined
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? n : undefined
}

interface PortfolioMember {
  userId: string
  email: string
  firstName: string
  lastName: string
  role: string
  status: string
}

const STEPS_CREATE = [
  { label: 'Lender', subtitle: 'Step 1 of 4 — Select lender' },
  { label: 'Loan Terms', subtitle: 'Step 2 of 4 — Configure loan terms' },
  { label: 'Assignment', subtitle: 'Step 3 of 4 — Assign & notes' },
  { label: 'Review', subtitle: 'Step 4 of 4 — Review & confirm' },
]
const STEPS_EDIT = [
  { label: 'Loan Terms', subtitle: 'Step 1 of 3 — Update loan terms' },
  { label: 'Assignment', subtitle: 'Step 2 of 3 — Assign & notes' },
  { label: 'Review', subtitle: 'Step 3 of 3 — Review & confirm' },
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
  const [searchParams] = useSearchParams()
  const editLoanId = searchParams.get('edit') || undefined
  const isEdit = !!editLoanId
  const STEPS = isEdit ? STEPS_EDIT : STEPS_CREATE
  const TOTAL_STEPS = STEPS.length

  const [step, setStep] = useState(1)
  const portfolioCurrency = usePortfolioCurrency()
  const portfolio = useActivePortfolio()
  const { can, isLoaded: permsLoaded } = usePermissions()
  const requiredPerm = isEdit ? 'Edit' : 'Create'
  const isAllowed = !permsLoaded ? null : can('loans', requiredPerm)

  const { data: loanProducts } = useActiveLoanProducts(portfolio?.id)
  const createLoan = useCreateLoan()
  const updateDraft = useUpdateDraftLoan()
  const { data: existingLoanData } = useLoan(editLoanId ?? '')
  const existingLoan = existingLoanData?.data
  const { data: lendersData, isLoading: lendersLoading } = useLenders({ size: 100 })

  // Officer dropdown — limit to actual portfolio members so we don't surface staff who can't
  // even access this portfolio. Pre-portfolio-RBAC, we listed every tenant user; that allowed
  // assigning loans to people who'd then get a 403 on every loan-related action.
  const { data: portfolioMembersData } = useQuery({
    queryKey: ['portfolio-members', portfolio?.id, 'loan-assignment'],
    queryFn: () => apiClient
      .get<PaginatedResponse<PortfolioMember>>(`/portfolios/${portfolio!.id}/members`, { params: { page: 0, size: 200 } })
      .then((r) => r.data.data),
    enabled: !!portfolio?.id,
    staleTime: 5 * 60 * 1000,
  })

  const lenders = lendersData?.data ?? []
  const staffUsers = useMemo(
    () => (portfolioMembersData ?? [])
      .filter((m) => m.status === 'ACTIVE' || m.status === 'ACCEPTED')
      .map((m) => ({ id: m.userId, firstName: m.firstName, lastName: m.lastName })),
    [portfolioMembersData],
  )

  const {
    register, handleSubmit, watch, trigger, setValue, reset, formState: { errors, touchedFields, isSubmitted },
  } = useForm<CreateLoanFormData>({
    resolver: zodResolver(createLoanSchema),
    // onTouched: validate after first blur, then re-validate on every change. This is the
    // mode that gives users the "fix it as you type" feedback they expect — errors clear the
    // moment input becomes valid instead of waiting for the next click on Next/Submit.
    mode: 'onTouched',
    defaultValues: { currency: portfolioCurrency, rateFrequency: 'PA' },
  })

  // Prefill when editing.
  // API sends nulls for optional fields; coerce to undefined so Zod's `.optional()` is happy.
  useEffect(() => {
    if (!isEdit || !existingLoan) return
    const undef = <T,>(v: T | null | undefined): T | undefined => (v == null ? undefined : v)
    const safeNum = (v: string | null | undefined): number | undefined => {
      if (v == null || v === '') return undefined
      const n = parseFloat(v)
      return Number.isFinite(n) ? n : undefined
    }
    const interestSnap = (existingLoan.interestModelSnapshot ?? {}) as Record<string, unknown>
    const repaySnap = (existingLoan.repaymentModelSnapshot ?? {}) as Record<string, unknown>
    const tenor = safeNum(existingLoan.tenorMonths)
    reset({
      lenderId: existingLoan.lenderId,
      loanProductId: undef(existingLoan.loanProductId),
      interestMethod: (interestSnap.interestMethod as InterestMethod | undefined) || undefined,
      compoundingFrequency: (interestSnap.compoundingFrequency as CompoundingFrequency | undefined) || undefined,
      rateFrequency: (existingLoan.rateFrequency === 'PM' ? 'PM' : 'PA'),
      paymentFrequency: undef(existingLoan.paymentFrequency) as PaymentFrequency | undefined,
      principalPaymentType: (repaySnap.principalPaymentType as PrincipalPaymentType | undefined) || undefined,
      interestRate: safeNum(existingLoan.interestRate),
      principalAmount: safeNum(existingLoan.principalAmount),
      tenorMonths: tenor != null ? Math.round(tenor) : undefined,
      disbursementDate: undef(existingLoan.disbursementDate)?.split('T')[0],
      currency: existingLoan.currency || portfolioCurrency,
      assignedOfficerId: undef(existingLoan.assignedOfficerId),
      notes: undef(existingLoan.notes),
    } as Partial<CreateLoanFormData>)
  }, [isEdit, existingLoan, portfolioCurrency, reset])

  const watchAll = watch()
  const selectedProduct = loanProducts?.find((p) => p.id === watchAll.loanProductId)
  const computedPeriods = calcPeriods(watchAll.tenorMonths, watchAll.paymentFrequency)
  const currency = watchAll.currency || portfolioCurrency

  // Show field errors only for fields the user has actually touched (or after attempted submit).
  // Without this, schema-level cross-field validation populates errors on every required field
  // the moment ONE field is touched, blasting red text across inputs the user hasn't visited.
  const showError = (field: keyof CreateLoanFormData): string | undefined => {
    const wasTouched = (touchedFields as Record<string, boolean | undefined>)[field as string]
    if (!wasTouched && !isSubmitted) return undefined
    const err = (errors as Record<string, { message?: string } | undefined>)[field as string]
    return err?.message
  }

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

  // Map UI step → semantic body step.
  // create: 1=lender 2=terms 3=assign 4=review.  edit: 1=terms 2=assign 3=review.
  const bodyStep = isEdit ? step + 1 : step

  // Step validation
  async function goNext() {
    if (bodyStep === 1) {
      const valid = await trigger(['lenderId'])
      if (!valid) return
    } else if (bodyStep === 2) {
      const valid = await trigger(['principalAmount', 'interestRate', 'tenorMonths', 'interestMethod', 'paymentFrequency', 'principalPaymentType'])
      if (!valid) return
    }
    setStep((s) => Math.min(s + 1, TOTAL_STEPS))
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
    const payload = {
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
      disbursementDate: data.disbursementDate || undefined,
      assignedOfficerId: data.assignedOfficerId || undefined,
      notes: data.notes || undefined,
    }
    if (isEdit && editLoanId) {
      updateDraft.mutate({ id: editLoanId, data: payload }, {
        onSuccess: () => {
          if (onComplete) onComplete()
          else navigate(`/loans/${editLoanId}`)
        },
      })
    } else {
      createLoan.mutate(
        { lenderId: data.lenderId, ...payload },
        {
          onSuccess: (response) => {
            if (onComplete) onComplete()
            else navigate(`/loans/${response.data.data.id}`)
          },
        },
      )
    }
  }

  // Lookup helpers
  const selectedLender = lenders.find((i) => i.id === watchAll.lenderId)
  const selectedOfficer = staffUsers.find((u) => u.id === watchAll.assignedOfficerId)

  // Page-level permission gate. Backend rejects unauthorized creates with 403, but rendering
  // the form to a user who can't submit it is a UX dead-end — show a clear deny screen and
  // bounce them back to the list.
  if (isAllowed === false) {
    return (
      <div className="rounded-2xl border bg-card p-8 text-center">
        <p className="text-base font-semibold">You don't have permission to {isEdit ? 'edit' : 'create'} loans.</p>
        <p className="mt-2 text-sm text-muted-foreground">Ask your portfolio owner to grant the {isEdit ? '"Edit"' : '"Create"'} action on the loans entity.</p>
        <Link to="/loans" className="mt-4 inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">
          Back to Loans
        </Link>
      </div>
    )
  }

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
          <p className="text-lg font-semibold tracking-tight">{isEdit ? `Edit draft loan${existingLoan ? ` ${existingLoan.loanCode}` : ''}` : 'New loan agreement'}</p>
          <p className="text-xs text-muted-foreground">{STEPS[step - 1].subtitle}</p>
        </div>

        {/* Step Bar — semantic ordered list with aria-current on the active step so screen
            readers announce "Step X of N: Label" naturally without us inventing custom labels. */}
        <ol
          aria-label={`${isEdit ? 'Edit loan' : 'Create loan'} progress`}
          className="flex items-center gap-0 border-b bg-card px-6 py-3.5"
        >
          {STEPS.map((s, idx) => {
            const num = idx + 1
            const isDone = num < step
            const isCurrent = num === step
            return (
              <li key={num} aria-current={isCurrent ? 'step' : undefined} className="flex flex-1 items-center gap-2">
                <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold transition-all ${isDone ? 'border border-emerald-100 bg-emerald-50 text-emerald-600 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-400' : isCurrent ? 'bg-primary text-primary-foreground shadow-[0_0_0_4px] shadow-primary/20' : 'border border-input bg-muted text-muted-foreground'}`} aria-hidden="true">
                  {isDone ? <Check className="h-3.5 w-3.5" /> : num}
                </div>
                <span className={`text-[13px] font-medium transition-colors ${isDone ? 'text-muted-foreground' : isCurrent ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>
                  <span className="sr-only">Step {num} of {TOTAL_STEPS}: </span>{s.label}{isDone ? ' (completed)' : isCurrent ? ' (current)' : ''}
                </span>
                {idx < STEPS.length - 1 && (
                  <div className={`mx-2 h-0.5 max-w-[40px] flex-1 transition-colors ${isDone ? 'bg-emerald-500' : 'bg-border'}`} aria-hidden="true" />
                )}
              </li>
            )
          })}
        </ol>

        {/* Live region announces step transitions for screen-reader users — without this they
            see content change but get no signal that they advanced. */}
        <p role="status" aria-live="polite" className="sr-only">
          {STEPS[step - 1].subtitle}
        </p>

        {/* Body. Previously had a global Enter→Next handler here; that broke textareas (Notes)
            because Enter advanced steps instead of inserting a newline. Removed — users use
            the explicit Next button or Tab+Enter on it. */}
        <div>
          <div className="max-h-[60vh] overflow-y-auto p-6">

            {/* ── Step 1: Lender ── */}
            {bodyStep === 1 && (
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-muted-foreground">
                    Lender <span className="text-destructive">*</span>
                  </label>
                  <select {...register('lenderId')} className={inputClass} disabled={lendersLoading}>
                    <option value="">{lendersLoading ? 'Loading lenders...' : 'Select lender...'}</option>
                    {lenders.map((inv) => <LenderOption key={inv.id} lender={inv} />)}
                  </select>
                  {showError('lenderId') && <p className="text-sm text-destructive">{showError('lenderId')}</p>}
                </div>
                <input type="hidden" {...register('currency')} />
              </div>
            )}

            {/* ── Step 2: Loan Terms ── */}
            {bodyStep === 2 && (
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
                    {showError('interestMethod') && <p className="text-sm text-destructive">{showError('interestMethod')}</p>}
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
                      <input type="number" step="0.01" {...register('interestRate', { setValueAs: emptyToUndef })} className={cn(inputClass, 'pl-7')} placeholder="0.00" />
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
                  {showError('interestRate') && <p className="text-sm text-destructive">{showError('interestRate')}</p>}
                </div>

                {/* Repayment config */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-muted-foreground">Repayment Frequency <span className="text-destructive">*</span></label>
                    <select {...register('paymentFrequency')} className={inputClass}>
                      <option value="">Select...</option>
                      {availableFrequencies.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                    </select>
                    {showError('paymentFrequency') && <p className="text-sm text-destructive">{showError('paymentFrequency')}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-muted-foreground">Principal Payment Type <span className="text-destructive">*</span></label>
                    <select {...register('principalPaymentType')} className={inputClass}>
                      <option value="">Select...</option>
                      {PRINCIPAL_TYPES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                    </select>
                    {showError('principalPaymentType') && <p className="text-sm text-destructive">{showError('principalPaymentType')}</p>}
                  </div>
                </div>

                {/* Principal + Tenor */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-muted-foreground">Principal Amount <span className="text-destructive">*</span></label>
                    <input type="number" step="0.01" {...register('principalAmount', { setValueAs: emptyToUndef })} className={inputClass} placeholder="0.00" />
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
                    {showError('principalAmount') && <p className="text-sm text-destructive">{showError('principalAmount')}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-muted-foreground">Loan Term (months) <span className="text-destructive">*</span></label>
                    <input type="number" {...register('tenorMonths', { setValueAs: emptyToUndef })} className={inputClass} placeholder="12" />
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
                    {showError('tenorMonths') && <p className="text-sm text-destructive">{showError('tenorMonths')}</p>}
                  </div>
                </div>

                {/* Disbursement date */}
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-muted-foreground">
                    Loan Start Date <span className="text-muted-foreground/50">(optional)</span>
                  </label>
                  <input type="date" {...register('disbursementDate')} className={inputClass} />
                  <p className="text-xs text-muted-foreground">
                    Defaults to today. Maturity is derived from start date + loan term. Editable until activation.
                  </p>
                </div>

              </div>
            )}

            {/* ── Step 3: Assignment & Notes ── */}
            {bodyStep === 3 && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-muted-foreground">Assign loan officer <span className="text-muted-foreground/50">(optional)</span></label>
                  <select {...register('assignedOfficerId')} className={inputClass}>
                    <option value="">Unassigned — anyone with permission can claim</option>
                    {staffUsers.map((u) => <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>)}
                  </select>
                  <p className="text-xs text-muted-foreground">Access is controlled by RBAC; this just records who's responsible.</p>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-muted-foreground">Notes</label>
                  <textarea rows={3} {...register('notes')} className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" placeholder="Any additional context..." />
                </div>
              </div>
            )}

            {/* ── Step 4: Review & Confirm ── */}
            {bodyStep === 4 && (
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
                  <ReviewField label="Start Date" value={watchAll.disbursementDate || 'Today'} />
                  <ReviewField label="Repayment Frequency" value={watchAll.paymentFrequency?.replace(/_/g, ' ') ?? '—'} />
                  <ReviewField label="Principal Type" value={watchAll.principalPaymentType?.replace(/_/g, ' ') ?? '—'} />
                  {computedPeriods && <ReviewField label="Total Payments" value={`${computedPeriods}`} />}
                  <ReviewField label="Assigned Officer" value={selectedOfficer ? `${selectedOfficer.firstName} ${selectedOfficer.lastName}` : 'Unassigned'} />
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
              {step < TOTAL_STEPS ? (
                <button type="button" onClick={goNext} disabled={bodyStep === 2 && hasBoundsError} className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed">
                  Next →
                </button>
              ) : (
                <button
                  type="button"
                  disabled={createLoan.isPending || updateDraft.isPending}
                  onClick={handleSubmit(onSubmit, (errs) => {
                    // Map each field to the step that owns it so the toast can route the user
                    // back to the right place. Without this, a missing principalAmount on the
                    // Review step just toasted "must be positive" with no hint where to fix it.
                    const fieldToStep: Record<string, number> = {
                      lenderId: isEdit ? -1 : 1,
                      interestMethod: isEdit ? 1 : 2, principalAmount: isEdit ? 1 : 2,
                      interestRate: isEdit ? 1 : 2, tenorMonths: isEdit ? 1 : 2,
                      paymentFrequency: isEdit ? 1 : 2, principalPaymentType: isEdit ? 1 : 2,
                      compoundingFrequency: isEdit ? 1 : 2, currency: isEdit ? 1 : 2,
                      assignedOfficerId: isEdit ? 2 : 3, notes: isEdit ? 2 : 3,
                    }
                    const firstField = Object.keys(errs)[0]
                    const firstError = errs[firstField as keyof typeof errs] as { message?: string } | undefined
                    const targetStep = fieldToStep[firstField] ?? step
                    if (targetStep > 0 && targetStep !== step) setStep(targetStep)
                    toast.error(firstError?.message || 'Please fix the highlighted fields before saving')
                    // eslint-disable-next-line no-console
                    console.warn('Loan form validation errors:', errs)
                  })}
                  className="inline-flex h-9 items-center rounded-md bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {isEdit ? (updateDraft.isPending ? 'Saving...' : 'Save changes') : (createLoan.isPending ? 'Creating...' : 'Create loan')}
                </button>
              )}
            </div>
          </div>

          {(createLoan.isError || updateDraft.isError) && (
            <div role="alert" className="border-t border-red-200 bg-red-50 px-6 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
              {getErrorMessage(createLoan.error || updateDraft.error, `Failed to ${isEdit ? 'save changes' : 'create loan'}. Please try again.`)}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function ReviewField({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-input bg-muted/50 p-3">
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-[15px] font-semibold">{value}</p>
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
