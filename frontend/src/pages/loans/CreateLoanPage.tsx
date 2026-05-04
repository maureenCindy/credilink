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
import type { ApiResponse } from '@/types/api.types'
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

interface AssignableUser {
  userId: string
  email: string
  firstName: string
  lastName: string
  role: string
  status: string
  isOwner: boolean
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
  // "One payment at maturity" is the user-friendly framing for BULLET — clearer than the
  // banking term and dovetails with hiding the principal-payment-type field below (since
  // there are no periods to amortize across, the principal-type dimension is meaningless).
  { value: 'BULLET', label: 'One payment at maturity', monthsPerPeriod: 0 },
]
// Principal payment type is only meaningful when there ARE periodic payments. We deliberately
// don't expose BULLET here as a user choice: it's redundant with INTEREST_ONLY when frequency
// is periodic (both mean "interest each period, principal at maturity"), and only valid as
// the auto-paired structure when frequency=BULLET. The form auto-sets BULLET internally
// when the user picks BULLET frequency, so the data shape stays consistent for the engine.
const PRINCIPAL_TYPES = [
  { value: 'AMORTIZED' as const, label: 'Amortized — equal payments' },
  { value: 'EQUAL_PRINCIPAL' as const, label: 'Equal principal — declining payments' },
  { value: 'INTEREST_ONLY' as const, label: 'Interest-only — principal at maturity' },
]

/**
 * Normalize legacy/edge-case principal-type values when frequency is periodic. Existing data
 * may have `principalPaymentType=BULLET` paired with a non-BULLET frequency — semantically
 * equivalent to INTEREST_ONLY. Map it on read so users don't see "no selection" in the
 * dropdown (BULLET isn't in PRINCIPAL_TYPES anymore) and so saving doesn't accidentally
 * persist the redundant value.
 */
function normalizePrincipalType(
  principalType: PrincipalPaymentType | undefined,
  frequency: PaymentFrequency | undefined,
): PrincipalPaymentType | undefined {
  if (principalType === 'BULLET' && frequency && frequency !== 'BULLET') {
    return 'INTEREST_ONLY'
  }
  return principalType
}

function calcPeriods(tenorMonths: number | undefined, frequency: string | undefined): number | null {
  if (!tenorMonths || !frequency) return null
  if (frequency === 'BULLET') return 1
  const freq = FREQUENCY_OPTIONS.find((f) => f.value === frequency)
  if (!freq || freq.monthsPerPeriod === 0) return 1
  return Math.max(1, Math.round(tenorMonths / freq.monthsPerPeriod))
}

const inputClass = inputClassName

/**
 * `onComplete` is reserved for embedding the wizard inside an onboarding/setup flow where the
 * containing page wants to advance its own state on a successful create instead of navigating
 * away. Loan-list and other "create from anywhere" entry points should NOT pass this prop —
 * they should just navigate to `/loans/new` and let the wizard route to the loan detail
 * after submit.
 */
interface CreateLoanPageProps {
  onComplete?: () => void
}

export default function CreateLoanPage({ onComplete }: CreateLoanPageProps = {}) {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const editLoanId = searchParams.get('edit') || undefined

  // Edit mode renders a single-page form, not the create wizard. The wizard's stepper makes
  // sense for first-time creation (guides through fields, defends with a Review step). For
  // edit, users typically tweak one or two terms and want to save without walking through a
  // four-screen flow. EditDraftLoanForm handles that case.
  if (editLoanId) {
    return <EditDraftLoanForm loanId={editLoanId} />
  }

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
  // Lender list — generous size cap so portfolios with hundreds of lenders aren't silently
  // truncated. If a tenant exceeds this, the dropdown should be replaced with a typeahead;
  // for now this covers all known accounts comfortably.
  const { data: lendersData, isLoading: lendersLoading } = useLenders({ size: 1000 })

  // "Assigned to" dropdown — uses /assignable instead of /members so the tenant Owner shows
  // up. The Owner has implicit access to every portfolio but never has a portfolio_member row,
  // so /members would silently exclude them — the most common assignee on small teams.
  const { data: assignableUsersData } = useQuery({
    queryKey: ['portfolio-assignable-users', portfolio?.id],
    queryFn: () => apiClient
      .get<ApiResponse<AssignableUser[]>>(`/portfolios/${portfolio!.id}/members/assignable`)
      .then((r) => r.data.data ?? []),
    enabled: !!portfolio?.id,
    staleTime: 5 * 60 * 1000,
  })

  const lenders = lendersData?.data ?? []
  const staffUsers = useMemo(
    () => (assignableUsersData ?? [])
      .map((u) => ({ id: u.userId, firstName: u.firstName, lastName: u.lastName, isOwner: u.isOwner })),
    [assignableUsersData],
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

  // Prefill from the loan calculator handoff. Runs once on mount in create mode — the
  // calculator stashes a JSON blob in sessionStorage on its "Create this loan" CTA, and we
  // hydrate the wizard from it so the user doesn't re-type. The key is cleared after read
  // so a refresh of the create page doesn't accidentally re-apply stale calculator state.
  useEffect(() => {
    if (isEdit) return
    try {
      const raw = sessionStorage.getItem('create-loan-prefill')
      if (!raw) return
      sessionStorage.removeItem('create-loan-prefill')
      const p = JSON.parse(raw) as {
        principal?: number
        interestRate?: number
        rateFrequency?: 'PA' | 'PM'
        disbursementDate?: string
        tenorMonths?: number
        interestMethod?: 'SIMPLE' | 'COMPOUND'
        compoundingFrequency?: 'MONTHLY' | 'QUARTERLY' | 'YEARLY'
        paymentFrequency?: PaymentFrequency
        principalPaymentType?: PrincipalPaymentType
        loanProductId?: string
        lenderId?: string
      }
      const opts = { shouldValidate: true, shouldDirty: true } as const
      if (p.principal !== undefined) setValue('principalAmount', p.principal, opts)
      if (p.interestRate !== undefined) setValue('interestRate', p.interestRate, opts)
      if (p.rateFrequency) setValue('rateFrequency', p.rateFrequency, opts)
      if (p.disbursementDate) setValue('disbursementDate', p.disbursementDate, opts)
      if (p.tenorMonths !== undefined) setValue('tenorMonths', p.tenorMonths, opts)
      if (p.interestMethod) setValue('interestMethod', p.interestMethod as InterestMethod, opts)
      if (p.compoundingFrequency) setValue('compoundingFrequency', p.compoundingFrequency as CompoundingFrequency, opts)
      if (p.paymentFrequency) setValue('paymentFrequency', p.paymentFrequency, opts)
      if (p.principalPaymentType) setValue('principalPaymentType', p.principalPaymentType, opts)
      if (p.loanProductId) setValue('loanProductId', p.loanProductId, opts)
      if (p.lenderId) setValue('lenderId', p.lenderId, opts)
    } catch {
      // Bad JSON — drop and continue. User just types from scratch.
    }
    // Mount-only intent. Re-running when setValue identity changes would re-apply stale
    // session data (we already cleared the key, but the dependency churn is unwanted).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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
      // Normalize legacy data: principalType=BULLET with periodic frequency is equivalent to
      // INTEREST_ONLY. The form's principal-type dropdown no longer offers BULLET as a user
      // choice, so map it on read to avoid an empty dropdown.
      principalPaymentType: normalizePrincipalType(
        (repaySnap.principalPaymentType as PrincipalPaymentType | undefined) || undefined,
        (existingLoan.paymentFrequency as PaymentFrequency | undefined) || undefined,
      ),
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

  /**
   * ARIA helper — wires aria-invalid + aria-describedby to the right error element id, so
   * screen readers announce the field as invalid and read the matching message. Keeps the
   * JSX flat by spreading the result onto each input.
   */
  const ariaForField = (field: keyof CreateLoanFormData) => {
    const hasError = !!showError(field)
    return {
      'aria-invalid': hasError || undefined,
      'aria-describedby': hasError ? `${field}-error` : undefined,
    }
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

  // When product is selected, pre-fill fields. Pass `shouldValidate: true` on every setValue
  // so existing field-level errors clear immediately — without it, the form would still show
  // "X is required" on inputs that just got valid values from the product template, until
  // the user re-touched each field.
  const applyProduct = (product: LoanProduct) => {
    const opts = { shouldValidate: true, shouldDirty: true } as const
    setValue('loanProductId', product.id, opts)
    if (product.interestMethod) setValue('interestMethod', product.interestMethod, opts)
    if (product.compoundingFrequency) setValue('compoundingFrequency', product.compoundingFrequency, opts)
    if (product.rateFrequency) setValue('rateFrequency', product.rateFrequency as 'PA' | 'PM', opts)
    if (product.defaultPaymentFrequency) setValue('paymentFrequency', product.defaultPaymentFrequency, opts)
    // Normalize: a product template with principalType=BULLET + non-BULLET frequency is the
    // legacy redundant case (semantically INTEREST_ONLY). Map it so the user doesn't see a
    // dropdown without their value visible.
    if (product.principalPaymentType) {
      const normalized = normalizePrincipalType(product.principalPaymentType, product.defaultPaymentFrequency)
      if (normalized) setValue('principalPaymentType', normalized, opts)
    }
    if (product.defaultRate) setValue('interestRate', parseFloat(product.defaultRate), opts)
    if (product.defaultTenor) setValue('tenorMonths', product.defaultTenor, opts)
  }

  const clearProduct = () => {
    setValue('loanProductId', undefined, { shouldValidate: true })
  }

  // Reactive currency default. `defaultValues` is a snapshot at form mount, so a portfolio
  // store that populates after mount would otherwise leave currency stuck at the initial value.
  // Re-set currency whenever portfolioCurrency changes, but only when the user hasn't manually
  // touched the currency field (we don't want to overwrite an explicit choice).
  useEffect(() => {
    if (!portfolioCurrency) return
    if (!touchedFields.currency && !watchAll.currency) {
      setValue('currency', portfolioCurrency)
    }
  }, [portfolioCurrency, touchedFields.currency, watchAll.currency, setValue])

  // Frequency=BULLET implies principalPaymentType=BULLET — there's only one payment, so
  // amortizing/equal-principal/interest-only structures are meaningless. Auto-pair them so
  // the user only has one decision to make ("when does the payment happen?") instead of
  // navigating two coupled fields.
  useEffect(() => {
    if (watchAll.paymentFrequency === 'BULLET' && watchAll.principalPaymentType !== 'BULLET') {
      setValue('principalPaymentType', 'BULLET', { shouldValidate: true })
    }
  }, [watchAll.paymentFrequency, watchAll.principalPaymentType, setValue])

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
  // Reuse the same gating rule the dropdown applies — the Review step shouldn't display name
  // parts the user can't otherwise see.
  const lenderLabel = useLenderLabel()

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
      <Link to="/loans" className="mb-4 inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="mr-1 h-4 w-4" /> Back to Loans
      </Link>

      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        {/* Header — slightly tighter padding on mobile */}
        <div className="border-b px-4 pb-3 pt-4 sm:px-6 sm:pb-4 sm:pt-5">
          <p className="text-base font-semibold tracking-tight sm:text-lg">{isEdit ? `Edit draft loan${existingLoan ? ` ${existingLoan.loanCode}` : ''}` : 'New loan agreement'}</p>
          <p className="text-xs text-muted-foreground">{STEPS[step - 1].subtitle}</p>
        </div>

        {/* Step Bar — labels collapse on small screens (icons + sr-only text only) so all 4
            steps fit without horizontal scroll on phones. Connector lines hide on mobile to
            recover space. */}
        <ol
          aria-label={`${isEdit ? 'Edit loan' : 'Create loan'} progress`}
          className="flex items-center gap-0 border-b bg-card px-4 py-3 sm:px-6 sm:py-3.5"
        >
          {STEPS.map((s, idx) => {
            const num = idx + 1
            const isDone = num < step
            const isCurrent = num === step
            return (
              <li key={num} aria-current={isCurrent ? 'step' : undefined} className="flex flex-1 items-center gap-2 min-w-0">
                <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold transition-all ${isDone ? 'border border-emerald-100 bg-emerald-50 text-emerald-600 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-400' : isCurrent ? 'bg-primary text-primary-foreground shadow-[0_0_0_4px] shadow-primary/20' : 'border border-input bg-muted text-muted-foreground'}`} aria-hidden="true">
                  {isDone ? <Check className="h-3.5 w-3.5" /> : num}
                </div>
                <span className={`text-[13px] font-medium transition-colors truncate ${isDone ? 'text-muted-foreground' : isCurrent ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>
                  <span className="sr-only">Step {num} of {TOTAL_STEPS}: </span>
                  {/* Hide label on tiny screens unless current — keeps the bar legible without overflowing. */}
                  <span className={isCurrent ? '' : 'hidden sm:inline'}>{s.label}</span>
                  <span className="sr-only">{isDone ? ' (completed)' : isCurrent ? ' (current)' : ''}</span>
                </span>
                {idx < STEPS.length - 1 && (
                  <div className={`mx-2 hidden h-0.5 max-w-[40px] flex-1 transition-colors sm:block ${isDone ? 'bg-emerald-500' : 'bg-border'}`} aria-hidden="true" />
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
          <div className="max-h-[70vh] overflow-y-auto p-4 sm:max-h-[60vh] sm:p-6">

            {/* ── Step 1: Lender ── */}
            {bodyStep === 1 && (
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-muted-foreground">
                    Lender <span className="text-destructive">*</span>
                  </label>
                  <select {...register('lenderId')} {...ariaForField('lenderId')} className={inputClass} disabled={lendersLoading}>
                    <option value="">{lendersLoading ? 'Loading lenders...' : 'Select lender...'}</option>
                    {lenders.map((inv) => <LenderOption key={inv.id} lender={inv} />)}
                  </select>
                  {showError('lenderId') && <p id="lenderId-error" className="text-sm text-destructive">{showError('lenderId')}</p>}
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
                    <select {...register('interestMethod')} {...ariaForField('interestMethod')} className={inputClass}>
                      <option value="">Select...</option>
                      {INTEREST_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                    </select>
                    {showError('interestMethod') && <p id="interestMethod-error" className="text-sm text-destructive">{showError('interestMethod')}</p>}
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
                      <input type="number" step="0.01" {...register('interestRate', { setValueAs: emptyToUndef })} {...ariaForField('interestRate')} className={cn(inputClass, 'pl-7')} placeholder="0.00" />
                    </div>
                    <select {...register('rateFrequency')} className={inputClass}>
                      <option value="PA">Per Annum (PA)</option>
                      <option value="PM">Per Month (PM)</option>
                    </select>
                  </div>
                  {selectedProduct?.minRate && selectedProduct?.maxRate && (
                    <p className="text-xs text-muted-foreground">{selectedProduct.minRate}–{selectedProduct.maxRate}% {selectedProduct.rateFrequency} allowed</p>
                  )}
                  <ProductBoundsHint kind="rate" value={watchAll.interestRate} product={selectedProduct} currency={currency} onSwitchToManual={clearProduct} />
                  {showError('interestRate') && <p id="interestRate-error" className="text-sm text-destructive">{showError('interestRate')}</p>}
                </div>

                {/* Repayment config — when frequency is BULLET (one payment at maturity),
                    the principal-payment-type dimension is meaningless (no periods). The
                    field is hidden and its value is auto-coupled to BULLET via useEffect. */}
                <div className={cn('grid gap-4', watchAll.paymentFrequency !== 'BULLET' && 'sm:grid-cols-2')}>
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-muted-foreground">Repayment Frequency <span className="text-destructive">*</span></label>
                    <select {...register('paymentFrequency')} {...ariaForField('paymentFrequency')} className={inputClass}>
                      <option value="">Select...</option>
                      {availableFrequencies.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                    </select>
                    {showError('paymentFrequency') && <p id="paymentFrequency-error" className="text-sm text-destructive">{showError('paymentFrequency')}</p>}
                    {selectedProduct && availableFrequencies.length === 1 && (
                      <p className="text-xs text-muted-foreground">
                        Only "{availableFrequencies[0].label}" is allowed by this product.{' '}
                        <Link to="/portfolio-settings/loan-products" className="underline hover:text-foreground">
                          Edit the product
                        </Link>{' '}
                        to expand options.
                      </p>
                    )}
                    {watchAll.paymentFrequency === 'BULLET' && (
                      <p className="text-xs text-muted-foreground">
                        One combined payment of principal + interest at maturity. No periodic payments.
                      </p>
                    )}
                  </div>
                  {watchAll.paymentFrequency !== 'BULLET' && (
                    <div className="space-y-1.5">
                      <label className="text-[13px] font-medium text-muted-foreground">Principal Payment Type <span className="text-destructive">*</span></label>
                      <select {...register('principalPaymentType')} {...ariaForField('principalPaymentType')} className={inputClass}>
                        <option value="">Select...</option>
                        {PRINCIPAL_TYPES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                      </select>
                      {showError('principalPaymentType') && <p id="principalPaymentType-error" className="text-sm text-destructive">{showError('principalPaymentType')}</p>}
                    </div>
                  )}
                </div>

                {/* Principal + Tenor */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-muted-foreground">Principal Amount <span className="text-destructive">*</span></label>
                    <input type="number" step="0.01" inputMode="decimal" {...register('principalAmount', { setValueAs: emptyToUndef })} {...ariaForField('principalAmount')} className={inputClass} placeholder="0.00" />
                    {selectedProduct?.minPrincipal && selectedProduct?.maxPrincipal && (
                      <p className="text-xs text-muted-foreground">{formatCurrency(selectedProduct.minPrincipal, currency, 0)} – {formatCurrency(selectedProduct.maxPrincipal, currency, 0)} allowed</p>
                    )}
                    <ProductBoundsHint kind="principal" value={watchAll.principalAmount} product={selectedProduct} currency={currency} onSwitchToManual={clearProduct} />
                    {showError('principalAmount') && <p id="principalAmount-error" className="text-sm text-destructive">{showError('principalAmount')}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-muted-foreground">Loan Term (months) <span className="text-destructive">*</span></label>
                    <input type="number" inputMode="numeric" {...register('tenorMonths', { setValueAs: emptyToUndef })} {...ariaForField('tenorMonths')} className={inputClass} placeholder="12" />
                    {selectedProduct?.minTenor && selectedProduct?.maxTenor && (
                      <p className="text-xs text-muted-foreground">{selectedProduct.minTenor}–{selectedProduct.maxTenor} months allowed</p>
                    )}
                    <ProductBoundsHint kind="tenor" value={watchAll.tenorMonths} product={selectedProduct} currency={currency} onSwitchToManual={clearProduct} />
                    {computedPeriods && watchAll.paymentFrequency && (
                      <p className="text-xs text-muted-foreground">
                        → {computedPeriods} {watchAll.paymentFrequency === 'BULLET' ? 'payment' : `${watchAll.paymentFrequency.replace(/_/g, ' ').toLowerCase()} payments`}
                      </p>
                    )}
                    {showError('tenorMonths') && <p id="tenorMonths-error" className="text-sm text-destructive">{showError('tenorMonths')}</p>}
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
                  <label htmlFor="assignedOfficerId" className="text-[13px] font-medium text-muted-foreground">Assigned to <span className="text-muted-foreground/50">(optional)</span></label>
                  <select id="assignedOfficerId" {...register('assignedOfficerId')} className={inputClass}>
                    <option value="">Unassigned — anyone with permission can claim</option>
                    {staffUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {`${u.firstName} ${u.lastName}`.trim()}{u.isOwner ? ' (Owner)' : ''}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-muted-foreground">Records who's responsible for this loan. Permissions are controlled by role, not by this field.</p>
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
                  <ReviewField label="Lender" value={selectedLender ? lenderLabel(selectedLender) : '—'} />
                  {selectedProduct && <ReviewField label="Product" value={selectedProduct.name} />}
                  <ReviewField label="Interest" value={`${watchAll.interestMethod?.toLowerCase() ?? '—'}${watchAll.compoundingFrequency ? ` (${watchAll.compoundingFrequency.toLowerCase()})` : ''}`} />
                  <ReviewField label="Rate" value={watchAll.interestRate != null ? `${watchAll.interestRate}% ${watchAll.rateFrequency}` : '—'} />
                  <ReviewField label="Principal" value={watchAll.principalAmount ? formatCurrency(watchAll.principalAmount, currency) : '—'} />
                  <ReviewField label="Loan Term" value={watchAll.tenorMonths ? `${watchAll.tenorMonths} months` : '—'} />
                  <ReviewField label="Start Date" value={watchAll.disbursementDate || 'Today'} />
                  <ReviewField label="Repayment Frequency" value={watchAll.paymentFrequency?.replace(/_/g, ' ') ?? '—'} />
                  <ReviewField label="Principal Type" value={watchAll.principalPaymentType?.replace(/_/g, ' ') ?? '—'} />
                  {computedPeriods && <ReviewField label="Total Payments" value={`${computedPeriods}`} />}
                  <ReviewField label="Assigned To" value={selectedOfficer ? `${selectedOfficer.firstName} ${selectedOfficer.lastName}` : 'Unassigned'} />
                </div>
              </div>
            )}
          </div>

          {/* Footer — sticky-ish on mobile, primary action right-aligned. Padding tightens on
              small screens to maximize the body area. */}
          <div className="flex items-center justify-between border-t bg-card px-4 py-3 sm:px-6 sm:py-4">
            <div>
              {step > 1 && (
                <button type="button" onClick={goBack} className="inline-flex h-9 items-center rounded-md px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
                  ← Back
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Link to="/loans" className="inline-flex h-9 items-center rounded-md px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
                Cancel
              </Link>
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

/**
 * Inline warning shown below rate/principal/tenor inputs when the user's value falls outside
 * the selected product template's allowed range. Surfaces the template name + range plus a
 * "Switch to manual configuration" action so users aren't stuck — the wizard previously
 * just showed "Below minimum of X" with no clear escape, leaving newcomers wondering why
 * Save was disabled.
 *
 * Doesn't loosen the bounds — the spirit of templates is consistency. It just routes users
 * to the right exit (manual config) when their inputs don't fit the chosen template.
 */
function ProductBoundsHint({
  kind,
  value,
  product,
  currency,
  onSwitchToManual,
}: {
  kind: 'rate' | 'principal' | 'tenor'
  value: number | null | undefined
  product: LoanProduct | undefined
  currency: string
  onSwitchToManual: () => void
}) {
  if (!product || value == null) return null

  let isLow = false
  let isHigh = false
  let actual = ''
  let range = ''

  if (kind === 'rate') {
    const min = product.minRate ? parseFloat(product.minRate) : null
    const max = product.maxRate ? parseFloat(product.maxRate) : null
    if (min != null && value < min) isLow = true
    if (max != null && value > max) isHigh = true
    actual = `${value}%`
    range = product.minRate && product.maxRate
      ? `${product.minRate}–${product.maxRate}% ${product.rateFrequency}`
      : product.minRate ? `min ${product.minRate}%`
      : product.maxRate ? `max ${product.maxRate}%`
      : ''
  } else if (kind === 'principal') {
    const min = product.minPrincipal ? parseFloat(product.minPrincipal) : null
    const max = product.maxPrincipal ? parseFloat(product.maxPrincipal) : null
    if (min != null && value < min) isLow = true
    if (max != null && value > max) isHigh = true
    actual = formatCurrency(value, currency, 0)
    range = product.minPrincipal && product.maxPrincipal
      ? `${formatCurrency(parseFloat(product.minPrincipal), currency, 0)}–${formatCurrency(parseFloat(product.maxPrincipal), currency, 0)}`
      : product.minPrincipal ? `min ${formatCurrency(parseFloat(product.minPrincipal), currency, 0)}`
      : product.maxPrincipal ? `max ${formatCurrency(parseFloat(product.maxPrincipal), currency, 0)}`
      : ''
  } else {
    if (product.minTenor != null && value < product.minTenor) isLow = true
    if (product.maxTenor != null && value > product.maxTenor) isHigh = true
    actual = `${value} month${value === 1 ? '' : 's'}`
    range = product.minTenor != null && product.maxTenor != null
      ? `${product.minTenor}–${product.maxTenor} months`
      : product.minTenor != null ? `min ${product.minTenor} months`
      : product.maxTenor != null ? `max ${product.maxTenor} months`
      : ''
  }

  if (!isLow && !isHigh) return null

  return (
    <p className="text-xs text-destructive">
      {actual} {isLow ? 'is below' : 'exceeds'} the <span className="font-semibold">{product.name}</span> template ({range}).{' '}
      <button
        type="button"
        onClick={onSwitchToManual}
        className="underline font-medium hover:text-destructive/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
      >
        Switch to manual configuration →
      </button>
    </p>
  )
}

// Format a lender label respecting per-field visibility tiers configured by the tenant.
// Always falls back to lenderCode (or a slice of the UUID) so users on a restricted role
// can still pick the right lender — without leaking name parts they're not allowed to see.
// Pure helper: shared by the dropdown option and the wizard's Review step.
function formatLenderLabel(
  lender: { id: string; lenderCode?: string; firstName?: string; surname?: string },
  firstHidden: boolean,
  surnameHidden: boolean,
): string {
  const code = lender.lenderCode || lender.id.slice(0, 8)
  if (firstHidden && surnameHidden) return code
  const first = firstHidden ? '' : (lender.firstName || '')
  const last = surnameHidden ? '' : (lender.surname || '')
  const name = `${first} ${last}`.trim()
  return name ? `${name} — ${code}` : code
}

// Wrap the visibility lookup in a hook so callers (Review step, summary cards) get a single
// formatter without re-deriving the gating rule. Keep LenderOption as its own consumer of
// the same helper — the dropdown is rendered inside `.map()` so the hook executes per option,
// but each call is just a cached IAM lookup.
function useLenderLabel(): (lender: { id: string; lenderCode?: string; firstName?: string; surname?: string }) => string {
  const { state: firstVis } = useFieldVisibility('lenders', 'firstName')
  const { state: surnameVis } = useFieldVisibility('lenders', 'surname')
  return (lender) => formatLenderLabel(lender, firstVis === 'hidden', surnameVis === 'hidden')
}

function LenderOption({ lender }: { lender: any }) {
  const formatLabel = useLenderLabel()
  return <option value={lender.id}>{formatLabel(lender)}</option>
}

// ────────────────────────────────────────────────────────────────────────────────
// Edit-draft single-page form
// ────────────────────────────────────────────────────────────────────────────────
//
// Replaces the wizard for the edit case. Same schema, same fields, same product-bounds
// validation — but rendered as one scrollable form with a sticky save button instead of a
// 3-step flow. The wizard's protective Review step exists because creating a loan commits to
// new data; on edit, users are tweaking known fields and re-reading every value adds friction
// without protection.

function EditDraftLoanForm({ loanId }: { loanId: string }) {
  const navigate = useNavigate()
  const portfolio = useActivePortfolio()
  const portfolioCurrency = usePortfolioCurrency()
  const { can, isLoaded: permsLoaded } = usePermissions()
  const isAllowed = !permsLoaded ? null : can('loans', 'Edit')

  const { data: existingLoanData, isLoading: loanLoading } = useLoan(loanId)
  const existingLoan = existingLoanData?.data
  const updateDraft = useUpdateDraftLoan()

  const { data: loanProducts } = useActiveLoanProducts(portfolio?.id)
  const { data: lendersData } = useLenders({ size: 1000 })
  const lenders = lendersData?.data ?? []

  const { data: assignableUsersData } = useQuery({
    queryKey: ['portfolio-assignable-users', portfolio?.id],
    queryFn: () => apiClient
      .get<ApiResponse<AssignableUser[]>>(`/portfolios/${portfolio!.id}/members/assignable`)
      .then((r) => r.data.data ?? []),
    enabled: !!portfolio?.id,
    staleTime: 5 * 60 * 1000,
  })
  const staffUsers = useMemo(
    () => (assignableUsersData ?? [])
      .map((u) => ({ id: u.userId, firstName: u.firstName, lastName: u.lastName, isOwner: u.isOwner })),
    [assignableUsersData],
  )

  const {
    register, handleSubmit, watch, setValue, reset, formState: { errors, touchedFields, isSubmitted, isDirty, isValid },
  } = useForm<CreateLoanFormData>({
    resolver: zodResolver(createLoanSchema),
    mode: 'onTouched',
    defaultValues: { rateFrequency: 'PA', currency: portfolioCurrency },
  })

  // Pre-fill from the existing loan once it loads. Coerces nullable API fields to undefined
  // so Zod's optional() chains accept them, and unwraps the JSONB snapshots into the flat
  // form shape (interestMethod, compoundingFrequency, principalPaymentType).
  useEffect(() => {
    if (!existingLoan) return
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
      // Normalize legacy data: principalType=BULLET with periodic frequency is equivalent to
      // INTEREST_ONLY. The form's principal-type dropdown no longer offers BULLET as a user
      // choice, so map it on read to avoid an empty dropdown.
      principalPaymentType: normalizePrincipalType(
        (repaySnap.principalPaymentType as PrincipalPaymentType | undefined) || undefined,
        (existingLoan.paymentFrequency as PaymentFrequency | undefined) || undefined,
      ),
      interestRate: safeNum(existingLoan.interestRate),
      principalAmount: safeNum(existingLoan.principalAmount),
      tenorMonths: tenor != null ? Math.round(tenor) : undefined,
      disbursementDate: undef(existingLoan.disbursementDate)?.split('T')[0],
      currency: existingLoan.currency || portfolioCurrency,
      assignedOfficerId: undef(existingLoan.assignedOfficerId),
      notes: undef(existingLoan.notes),
    } as Partial<CreateLoanFormData>)
  }, [existingLoan, portfolioCurrency, reset])

  const watchAll = watch()
  const selectedProduct = loanProducts?.find((p) => p.id === watchAll.loanProductId)
  const computedPeriods = calcPeriods(watchAll.tenorMonths, watchAll.paymentFrequency)
  const currency = watchAll.currency || portfolioCurrency

  // BULLET frequency auto-couples principal-type to BULLET (no periods to amortize across).
  // Mirror of the rule in the create wizard — see CreateLoanPage useEffect for the full
  // explanation.
  useEffect(() => {
    if (watchAll.paymentFrequency === 'BULLET' && watchAll.principalPaymentType !== 'BULLET') {
      setValue('principalPaymentType', 'BULLET', { shouldValidate: true })
    }
  }, [watchAll.paymentFrequency, watchAll.principalPaymentType, setValue])

  // Same product-bounds rule the create wizard enforces — values outside min/max get a
  // visible warning and block the Save button below.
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

  const availableFrequencies = selectedProduct
    ? FREQUENCY_OPTIONS.filter((f) => selectedProduct.allowedPaymentFrequencies.includes(f.value))
    : FREQUENCY_OPTIONS

  const applyProduct = (product: LoanProduct) => {
    const opts = { shouldValidate: true, shouldDirty: true } as const
    setValue('loanProductId', product.id, opts)
    if (product.interestMethod) setValue('interestMethod', product.interestMethod, opts)
    if (product.compoundingFrequency) setValue('compoundingFrequency', product.compoundingFrequency, opts)
    if (product.rateFrequency) setValue('rateFrequency', product.rateFrequency as 'PA' | 'PM', opts)
    if (product.defaultPaymentFrequency) setValue('paymentFrequency', product.defaultPaymentFrequency, opts)
    // Normalize: a product template with principalType=BULLET + non-BULLET frequency is the
    // legacy redundant case (semantically INTEREST_ONLY). Map it so the user doesn't see a
    // dropdown without their value visible.
    if (product.principalPaymentType) {
      const normalized = normalizePrincipalType(product.principalPaymentType, product.defaultPaymentFrequency)
      if (normalized) setValue('principalPaymentType', normalized, opts)
    }
    if (product.defaultRate) setValue('interestRate', parseFloat(product.defaultRate), opts)
    if (product.defaultTenor) setValue('tenorMonths', product.defaultTenor, opts)
  }

  const clearProduct = () => setValue('loanProductId', undefined, { shouldValidate: true })

  const showError = (field: keyof CreateLoanFormData): string | undefined => {
    const wasTouched = (touchedFields as Record<string, boolean | undefined>)[field as string]
    if (!wasTouched && !isSubmitted) return undefined
    const err = (errors as Record<string, { message?: string } | undefined>)[field as string]
    return err?.message
  }
  const ariaForField = (field: keyof CreateLoanFormData) => {
    const hasError = !!showError(field)
    return {
      'aria-invalid': hasError || undefined,
      'aria-describedby': hasError ? `${field}-error` : undefined,
    }
  }

  const onSubmit = (data: CreateLoanFormData) => {
    if (isNaN(data.principalAmount)) {
      toast.error('Please enter a valid principal amount')
      return
    }
    const periods = calcPeriods(data.tenorMonths, data.paymentFrequency)
    const payload = {
      // lenderId only sent when changed — backend skips lender swap when value matches.
      // (We could conditionally include based on isDirty, but a no-op equal-id swap is cheap
      // and the backend's value-equality check gates the actual update.)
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
      disbursementDate: data.disbursementDate || undefined,
      assignedOfficerId: data.assignedOfficerId || undefined,
      notes: data.notes || undefined,
    }
    updateDraft.mutate({ id: loanId, data: payload }, {
      onSuccess: () => navigate(`/loans/${loanId}`),
    })
  }

  // Permission-deny screen — same shape as the wizard's so the experience is consistent.
  if (isAllowed === false) {
    return (
      <div className="rounded-2xl border bg-card p-8 text-center">
        <p className="text-base font-semibold">You don't have permission to edit loans.</p>
        <p className="mt-2 text-sm text-muted-foreground">Ask your portfolio owner to grant the "Edit" action on the loans entity.</p>
        <Link to={`/loans/${loanId}`} className="mt-4 inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">
          Back to loan
        </Link>
      </div>
    )
  }

  if (loanLoading || !existingLoan) {
    return (
      <div className="space-y-3">
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
        <div className="h-64 animate-pulse rounded-2xl border bg-muted/30" />
      </div>
    )
  }

  return (
    <div className="space-y-0 pb-24">
      <Link to={`/loans/${loanId}`} className="mb-4 inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="mr-1 h-4 w-4" /> Back to loan
      </Link>

      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="border-b px-4 pb-3 pt-4 sm:px-6 sm:pb-4 sm:pt-5">
          <p className="text-base font-semibold tracking-tight sm:text-lg">Edit draft loan {existingLoan.loanCode}</p>
          <p className="text-xs text-muted-foreground">
            Update loan terms, assignment, or notes. All amounts in <span className="font-medium">{existingLoan.currency}</span> (the portfolio currency).
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit, (errs) => {
          const firstField = Object.keys(errs)[0]
          const firstError = errs[firstField as keyof typeof errs] as { message?: string } | undefined
          toast.error(firstError?.message || 'Please fix the highlighted fields before saving')
        })} className="p-4 sm:p-6 space-y-6">

          {/* Loan terms — the meat of the edit. All fields visible at once. Currency isn't
              shown as a "locked" field because it's a portfolio-level setting (1 currency per
              portfolio), not a per-loan property — the header subtitle already calls it out. */}
          <section aria-labelledby="terms-heading" className="space-y-5">
            <h2 id="terms-heading" className="text-sm font-semibold">Loan terms</h2>

            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-muted-foreground">Lender <span className="text-destructive">*</span></label>
              <select {...register('lenderId')} {...ariaForField('lenderId')} className={inputClass}>
                <option value="">Select lender...</option>
                {lenders.map((inv) => <LenderOption key={inv.id} lender={inv} />)}
              </select>
              {showError('lenderId') && <p id="lenderId-error" className="text-sm text-destructive">{showError('lenderId')}</p>}
              <p className="text-xs text-muted-foreground">Lender swaps are blocked while approvals are pending — recall the submission first if you need to change.</p>
            </div>

            {loanProducts && loanProducts.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-muted-foreground">
                  Template <span className="text-muted-foreground/50">(optional — picking a template overwrites these fields with its defaults)</span>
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
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-muted-foreground">Interest method <span className="text-destructive">*</span></label>
                <select {...register('interestMethod')} {...ariaForField('interestMethod')} className={inputClass}>
                  <option value="">Select...</option>
                  {INTEREST_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
                {showError('interestMethod') && <p id="interestMethod-error" className="text-sm text-destructive">{showError('interestMethod')}</p>}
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

            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-muted-foreground">Interest rate <span className="text-destructive">*</span></label>
              <div className="grid grid-cols-2 gap-3">
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
                  <input type="number" step="0.01" {...register('interestRate', { setValueAs: emptyToUndef })} {...ariaForField('interestRate')} className={cn(inputClass, 'pl-7')} placeholder="0.00" />
                </div>
                <select {...register('rateFrequency')} className={inputClass}>
                  <option value="PA">Per annum (PA)</option>
                  <option value="PM">Per month (PM)</option>
                </select>
              </div>
              {selectedProduct?.minRate && selectedProduct?.maxRate && (
                <p className="text-xs text-muted-foreground">{selectedProduct.minRate}–{selectedProduct.maxRate}% {selectedProduct.rateFrequency} allowed</p>
              )}
              <ProductBoundsHint kind="rate" value={watchAll.interestRate} product={selectedProduct} currency={currency} onSwitchToManual={clearProduct} />
              {showError('interestRate') && <p id="interestRate-error" className="text-sm text-destructive">{showError('interestRate')}</p>}
            </div>

            {/* Frequency=BULLET hides the principal-type field — see CreateLoanPage wizard
                for the full reasoning. The auto-couple effect above keeps the form value in
                sync. */}
            <div className={cn('grid gap-4', watchAll.paymentFrequency !== 'BULLET' && 'sm:grid-cols-2')}>
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-muted-foreground">Repayment frequency <span className="text-destructive">*</span></label>
                <select {...register('paymentFrequency')} {...ariaForField('paymentFrequency')} className={inputClass}>
                  <option value="">Select...</option>
                  {availableFrequencies.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                </select>
                {showError('paymentFrequency') && <p id="paymentFrequency-error" className="text-sm text-destructive">{showError('paymentFrequency')}</p>}
                {selectedProduct && availableFrequencies.length === 1 && (
                  <p className="text-xs text-muted-foreground">
                    Only "{availableFrequencies[0].label}" is allowed by this product.{' '}
                    <Link to="/portfolio-settings/loan-products" className="underline hover:text-foreground">
                      Edit the product
                    </Link>{' '}
                    to expand options.
                  </p>
                )}
                {watchAll.paymentFrequency === 'BULLET' && (
                  <p className="text-xs text-muted-foreground">
                    One combined payment of principal + interest at maturity. No periodic payments.
                  </p>
                )}
              </div>
              {watchAll.paymentFrequency !== 'BULLET' && (
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-muted-foreground">Principal payment type <span className="text-destructive">*</span></label>
                  <select {...register('principalPaymentType')} {...ariaForField('principalPaymentType')} className={inputClass}>
                    <option value="">Select...</option>
                    {PRINCIPAL_TYPES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                  </select>
                  {showError('principalPaymentType') && <p id="principalPaymentType-error" className="text-sm text-destructive">{showError('principalPaymentType')}</p>}
                </div>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-muted-foreground">Principal amount <span className="text-destructive">*</span></label>
                <input type="number" step="0.01" inputMode="decimal" {...register('principalAmount', { setValueAs: emptyToUndef })} {...ariaForField('principalAmount')} className={inputClass} placeholder="0.00" />
                {selectedProduct?.minPrincipal && selectedProduct?.maxPrincipal && (
                  <p className="text-xs text-muted-foreground">{formatCurrency(selectedProduct.minPrincipal, currency, 0)} – {formatCurrency(selectedProduct.maxPrincipal, currency, 0)} allowed</p>
                )}
                <ProductBoundsHint kind="principal" value={watchAll.principalAmount} product={selectedProduct} currency={currency} onSwitchToManual={clearProduct} />
                {showError('principalAmount') && <p id="principalAmount-error" className="text-sm text-destructive">{showError('principalAmount')}</p>}
              </div>
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-muted-foreground">Loan term (months) <span className="text-destructive">*</span></label>
                <input type="number" inputMode="numeric" {...register('tenorMonths', { setValueAs: emptyToUndef })} {...ariaForField('tenorMonths')} className={inputClass} placeholder="12" />
                {selectedProduct?.minTenor && selectedProduct?.maxTenor && (
                  <p className="text-xs text-muted-foreground">{selectedProduct.minTenor}–{selectedProduct.maxTenor} months allowed</p>
                )}
                <ProductBoundsHint kind="tenor" value={watchAll.tenorMonths} product={selectedProduct} currency={currency} onSwitchToManual={clearProduct} />
                {computedPeriods && watchAll.paymentFrequency && (
                  <p className="text-xs text-muted-foreground">
                    → {computedPeriods} {watchAll.paymentFrequency === 'BULLET' ? 'payment' : `${watchAll.paymentFrequency.replace(/_/g, ' ').toLowerCase()} payments`}
                  </p>
                )}
                {showError('tenorMonths') && <p id="tenorMonths-error" className="text-sm text-destructive">{showError('tenorMonths')}</p>}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-muted-foreground">
                Loan start date <span className="text-muted-foreground/50">(optional)</span>
              </label>
              <input type="date" {...register('disbursementDate')} className={inputClass} />
              <p className="text-xs text-muted-foreground">Defaults to activation day. Maturity is derived from start date + loan term.</p>
            </div>
          </section>

          {/* Assignment + notes */}
          <section aria-labelledby="assignment-heading" className="space-y-4">
            <h2 id="assignment-heading" className="text-sm font-semibold">Assignment & notes</h2>
            <div className="space-y-1.5">
              <label htmlFor="assignedOfficerId" className="text-[13px] font-medium text-muted-foreground">Assigned to <span className="text-muted-foreground/50">(optional)</span></label>
              <select id="assignedOfficerId" {...register('assignedOfficerId')} className={inputClass}>
                <option value="">Unassigned — anyone with permission can claim</option>
                {staffUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {`${u.firstName} ${u.lastName}`.trim()}{u.isOwner ? ' (Owner)' : ''}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">Records who's responsible for this loan. Permissions are controlled by role, not by this field.</p>
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-muted-foreground">Notes</label>
              <textarea rows={3} {...register('notes')} className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" placeholder="Any additional context..." />
            </div>
          </section>

          {(updateDraft.isError) && (
            <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
              {getErrorMessage(updateDraft.error, 'Failed to save changes. Please try again.')}
            </div>
          )}

          {/* Sticky save bar — always visible while editing so users don't have to scroll back
              to the top after changing a field deep in the form. */}
          <div className="sticky -bottom-4 -mx-4 -mb-4 flex items-center justify-between gap-3 border-t bg-card px-4 py-3 sm:-bottom-6 sm:-mx-6 sm:-mb-6 sm:px-6 sm:py-4">
            <p className="text-xs text-muted-foreground">
              {isDirty ? 'Unsaved changes' : 'No changes yet'}
            </p>
            <div className="flex items-center gap-2">
              <Link to={`/loans/${loanId}`} className="inline-flex h-9 items-center rounded-md px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
                Cancel
              </Link>
              <button
                type="submit"
                disabled={!isDirty || hasBoundsError || updateDraft.isPending || (isSubmitted && !isValid)}
                className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {updateDraft.isPending ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
