import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate, Link } from 'react-router-dom'
import { Pencil, Shield } from 'lucide-react'
import { createLenderSchema, type CreateLenderFormData } from '@/schemas/lender.schema'
import { useCreateLender } from '@/hooks/useLenders'
import { useTenantStore } from '@/stores/tenant.store'
import { usePermissions } from '@/providers/PermissionProvider'
import { LenderForm } from '@/components/lenders/LenderForm'
import { PaymentMethodsForm } from '@/components/lenders/PaymentMethodsForm'
import { NextOfKinForm } from '@/components/lenders/NextOfKinForm'
import { inputClassName } from '@/lib/styles'
import { getErrorMessage } from '@/lib/api-error'

// Title-case the payment method enum for the review step. Bank transfer reads better than
// BANK TRANSFER. Fall back to the raw enum so a future method we haven't labelled doesn't
// disappear from the review.
const PAYMENT_METHOD_LABELS: Record<string, string> = {
  BANK_TRANSFER: 'Bank transfer',
  MOBILE_MONEY: 'Mobile money',
  CASH: 'Cash',
  OTHER: 'Other',
}

function ReviewField({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium">{value}</dd>
    </div>
  )
}

const STEPS = ['Lender Profile', 'Payment Instructions', 'Next of Kin', 'Review & Submit'] as const
type Step = 0 | 1 | 2 | 3

export default function LenderOnboardingPage() {
  const [step, setStep] = useState<Step>(0)
  const navigate = useNavigate()
  const createLender = useCreateLender()
  const { canAccess, can, canSeeField, isLoaded: permsLoaded } = usePermissions()
  const canCreateLender = useTenantStore((s) => s.canCreateLender)
  const usage = useTenantStore((s) => s.usage)

  // Page-level gate. The onboarding form collects `full`-tier IAM fields (idNumber, address,
  // NOK details, paymentMethods) — anyone allowed to onboard a lender should be allowed to
  // see those fields too, otherwise the form produces records the user can't read back. So
  // the gate is the union: lenders entity access + Create action + full field tier.
  const isAllowed = !permsLoaded
    ? null
    : (canAccess('lenders') && can('lenders', 'Create') && canSeeField('lenders', 'full'))
  // Plan limit mirror — list page disables the Add button when capped; this page must also
  // refuse, otherwise the user can complete a full wizard for nothing.
  const planAllows = canCreateLender()

  const {
    register,
    handleSubmit,
    trigger,
    getValues,
    watch,
    setValue,
    formState: { errors, isDirty },
  } = useForm<CreateLenderFormData>({
    resolver: zodResolver(createLenderSchema),
    defaultValues: {
      lenderType: 'INDIVIDUAL',
    },
  })

  // Warn before navigating away with unsaved work. The browser's stock prompt is enough —
  // we don't try to override the message (browsers ignore custom strings since 2018) and we
  // bail when the form is pristine or already submitted to avoid surprising the happy path.
  useEffect(() => {
    if (!isDirty || createLender.isSuccess) return
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [isDirty, createLender.isSuccess])

  const goToStep = async (target: Step) => {
    if (target > step) {
      let valid = false
      if (step === 0) {
        // Validation is shape-aware: companyName only matters for CORPORATE (the schema's
        // refine catches it on submit; we surface the error early at step transition for
        // INDIVIDUAL we don't bother validating it).
        const isCorporate = getValues('lenderType') === 'CORPORATE'
        const fields: (keyof CreateLenderFormData)[] = isCorporate
          ? ['firstName', 'surname', 'email', 'phone', 'idNumber', 'address', 'companyName']
          : ['firstName', 'surname', 'email', 'phone', 'idNumber', 'address']
        valid = await trigger(fields)
      } else if (step === 1) {
        valid = true // payment methods optional
      } else if (step === 2) {
        // Next of kin is optional — validate only if fields were filled
        const nok = getValues('nextOfKin')
        if (nok?.fullName || nok?.phone) {
          valid = await trigger(['nextOfKin.fullName', 'nextOfKin.relationship', 'nextOfKin.phone'])
        } else {
          valid = true
        }
      }
      if (!valid) return
    }
    setStep(target)
  }

  const onSubmit = (data: CreateLenderFormData) => {
    // Strip empty nextOfKin if not filled. Destructure-and-omit instead of `delete` keeps
    // the type honest — no `as any` cast needed.
    const { nextOfKin, ...rest } = data
    const payload: CreateLenderFormData = nextOfKin?.fullName ? data : rest
    createLender.mutate(payload, {
      onSuccess: (response) => {
        navigate(`/lenders/${response.data.id}`)
      },
    })
  }

  const values = getValues()
  const isCorporate = values.lenderType === 'CORPORATE'
  // Compose the review-step "Name" once, so unfilled fields render as `—` instead of the
  // previous "undefined undefined" / leading-space artifact. firstName/surname are required
  // by the schema, but they may be blank during the review-step preview before validation
  // has run.
  const reviewName = [values.firstName, values.surname].filter((s) => s && s.trim()).join(' ') || null

  // Permissions still resolving — show a thin shell so we don't flash the deny screen.
  if (isAllowed === null) {
    return <div className="mx-auto w-full space-y-6"><div className="h-9 w-64 animate-pulse rounded bg-muted" /></div>
  }
  if (!isAllowed) {
    return (
      <div className="mx-auto w-full space-y-4">
        <Link to="/lenders" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          ← Back to lenders
        </Link>
        <div className="rounded-lg border border-dashed p-8 text-center">
          <Shield className="mx-auto h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
          <p className="mt-3 text-base font-medium">You don't have access to add lenders</p>
          <p className="mt-1 text-sm text-muted-foreground">Ask an admin to grant the Create permission on the Lenders role.</p>
        </div>
      </div>
    )
  }
  // Plan limit reached — refuse before the user fills 4 steps for nothing. List page mirrors
  // this with a banner; on the onboarding page we block at the door instead.
  if (!planAllows) {
    return (
      <div className="mx-auto w-full space-y-4">
        <Link to="/lenders" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          ← Back to lenders
        </Link>
        <div className="rounded-md border border-amber-200 bg-amber-50 p-6 text-center text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
          <p className="font-medium">Plan limit reached</p>
          <p className="mt-1">
            You're at the {usage?.maxLenders ?? '—'}-lender cap on this plan. Upgrade to onboard more.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Onboard New Lender</h1>
        <p className="text-muted-foreground">
          Complete the following steps to register a new lender
        </p>
      </div>

      {/* Step indicators */}
      <div className="flex items-center gap-2">
        {STEPS.map((label, index) => (
          <div key={label} className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => index < step && setStep(index as Step)}
              className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium ${
                index === step
                  ? 'bg-primary text-primary-foreground'
                  : index < step
                    ? 'bg-primary/20 text-primary cursor-pointer'
                    : 'bg-muted text-muted-foreground'
              }`}
            >
              {index + 1}
            </button>
            <span className={`text-sm ${index === step ? 'font-medium' : 'text-muted-foreground'}`}>
              {label}
            </span>
            {index < STEPS.length - 1 && <div className="mx-2 h-px w-8 bg-border" />}
          </div>
        ))}
      </div>

      {/* Form */}
      <form onSubmit={(e) => e.preventDefault()} className="rounded-lg border bg-card p-6">
        {step === 0 && (
          <LenderForm register={register} errors={errors} watch={watch} setValue={setValue} />
        )}

        {step === 1 && (
          <div className="space-y-6">
            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-semibold">Payment Reference</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Cross-account guidance shown to whoever is making the repayment. Both fields are optional.
                </p>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="payment-instruction-reference" className="text-sm font-medium">Reference</label>
                <input
                  id="payment-instruction-reference"
                  type="text"
                  maxLength={120}
                  autoComplete="off"
                  {...register('paymentInstructionReference')}
                  className={inputClassName}
                  placeholder="e.g. Use the loan code as the payment reference"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="payment-instruction-notes" className="text-sm font-medium">Notes</label>
                <textarea
                  id="payment-instruction-notes"
                  rows={3}
                  maxLength={2000}
                  {...register('paymentInstructionNotes')}
                  className={`${inputClassName} min-h-18 py-2`}
                  placeholder="Anything else the payer should know — e.g. preferred currency, cutoff times."
                />
              </div>
            </div>

            <div className="space-y-3 border-t pt-6">
              <div>
                <h3 className="text-sm font-semibold">Account Details</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Where to send funds. Up to 3 accounts; one is always the default.
                </p>
              </div>
              <PaymentMethodsForm watch={watch} setValue={setValue} />
            </div>
          </div>
        )}

        {step === 2 && <NextOfKinForm register={register} errors={errors} />}

        {step === 3 && (
          <div className="space-y-6">
            <div className="rounded-md border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
              Please review the details below before submitting. Click <strong>Edit</strong> on any section to make changes.
            </div>

            {/* Lender details review */}
            <div>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                  Lender Details
                </h3>
                <button type="button" onClick={() => setStep(0)} className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/10 transition-colors">
                  <Pencil className="h-3 w-3" /> Edit
                </button>
              </div>
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-sm">
                <ReviewField label="Type" value={isCorporate ? 'Corporate' : 'Individual'} />
                {isCorporate && <ReviewField label="Company Name" value={values.companyName} />}
                <ReviewField label={isCorporate ? 'Contact Name' : 'Name'} value={reviewName} />
                <ReviewField label="Email" value={values.email} />
                <ReviewField label="Phone" value={values.phone} />
                <ReviewField label={isCorporate ? 'Registration No.' : 'ID Number'} value={values.idNumber} />
                <ReviewField label="Address" value={values.address} />
              </dl>
            </div>

            {/* Payment instructions review */}
            {((values.paymentMethods && values.paymentMethods.length > 0) ||
              values.paymentInstructionReference || values.paymentInstructionNotes) && (
              <div className="border-t pt-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                    Payment Instructions
                  </h3>
                  <button type="button" onClick={() => setStep(1)} className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/10 transition-colors">
                    <Pencil className="h-3 w-3" /> Edit
                  </button>
                </div>
                {(values.paymentInstructionReference || values.paymentInstructionNotes) && (
                  <dl className="mb-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                    <ReviewField label="Reference" value={values.paymentInstructionReference} />
                    <ReviewField label="Notes" value={values.paymentInstructionNotes} />
                  </dl>
                )}
                <div className="space-y-2">
                  {values.paymentMethods?.map((pm, i) => (
                    <div key={i} className="rounded-lg border px-3 py-2 text-sm">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{pm.label || pm.method}</span>
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">{PAYMENT_METHOD_LABELS[pm.method] ?? pm.method.replace(/_/g, ' ').toLowerCase()}</span>
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">{pm.currency}</span>
                        {pm.isDefault && <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">Default</span>}
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {pm.bankName && <span>{pm.bankName} </span>}
                        {pm.accountNumber && <span>- {pm.accountNumber} </span>}
                        {pm.mobileProvider && <span>({pm.mobileProvider}) </span>}
                        {pm.accountName && <span>- {pm.accountName}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Next of kin review */}
            {values.nextOfKin?.fullName && (
              <div className="border-t pt-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Next of Kin</h3>
                  <button type="button" onClick={() => setStep(2)} className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/10 transition-colors">
                    <Pencil className="h-3 w-3" /> Edit
                  </button>
                </div>
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-sm">
                  <ReviewField label="Full Name" value={values.nextOfKin.fullName} />
                  <ReviewField label="Relationship" value={values.nextOfKin.relationship} />
                  <ReviewField label="Phone" value={values.nextOfKin.phone} />
                  <ReviewField label="Email" value={values.nextOfKin.email} />
                  <ReviewField label="Address" value={values.nextOfKin.physicalAddress} />
                </dl>
              </div>
            )}
          </div>
        )}

        {createLender.isError && (
          <p role="alert" className="mt-4 text-sm text-destructive">
            {getErrorMessage(createLender.error, 'Failed to create lender. Please try again.')}
          </p>
        )}

        {/* Navigation */}
        <div className="mt-6 flex justify-between border-t pt-4">
          <button
            type="button"
            onClick={() => step > 0 && setStep((step - 1) as Step)}
            disabled={step === 0}
            className="inline-flex h-10 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted disabled:opacity-50"
          >
            Back
          </button>

          {step < 3 ? (
            <button
              type="button"
              onClick={() => goToStep((step + 1) as Step)}
              className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit(onSubmit)}
              disabled={createLender.isPending}
              className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {createLender.isPending ? 'Creating...' : 'Create Lender'}
            </button>
          )}
        </div>
      </form>
    </div>
  )
}
