import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import { Pencil } from 'lucide-react'
import { createLenderSchema, type CreateLenderFormData } from '@/schemas/lender.schema'
import { useCreateLender } from '@/hooks/useLenders'
import { LenderForm } from '@/components/lenders/LenderForm'
import { PaymentMethodsForm } from '@/components/lenders/PaymentMethodsForm'
import { NextOfKinForm } from '@/components/lenders/NextOfKinForm'
import { inputClassName } from '@/lib/styles'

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

  const {
    register,
    handleSubmit,
    trigger,
    getValues,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CreateLenderFormData>({
    resolver: zodResolver(createLenderSchema),
    defaultValues: {
      lenderType: 'INDIVIDUAL',
    },
  })

  const goToStep = async (target: Step) => {
    if (target > step) {
      let valid = false
      if (step === 0) {
        valid = await trigger(['firstName', 'surname', 'email', 'phone', 'idNumber', 'address', 'companyName'])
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
    // Strip empty nextOfKin if not filled
    const payload = { ...data }
    if (!payload.nextOfKin?.fullName) {
      delete (payload as any).nextOfKin
    }
    createLender.mutate(payload, {
      onSuccess: (response) => {
        navigate(`/lenders/${response.data.id}`)
      },
    })
  }

  const values = getValues()
  const isCorporate = values.lenderType === 'CORPORATE'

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
                <label className="text-sm font-medium">Reference</label>
                <input
                  type="text"
                  maxLength={120}
                  {...register('paymentInstructionReference')}
                  className={inputClassName}
                  placeholder="e.g. Use the loan code as the payment reference"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Notes</label>
                <textarea
                  rows={3}
                  maxLength={2000}
                  {...register('paymentInstructionNotes')}
                  className={`${inputClassName} min-h-[72px] py-2`}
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
                <ReviewField label={isCorporate ? 'Contact Name' : 'Name'} value={`${values.firstName} ${values.surname}`} />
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
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">{pm.method.replace('_', ' ')}</span>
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
          <p className="mt-4 text-sm text-destructive">
            {(createLender.error as any)?.response?.data?.message || 'Failed to create lender. Please try again.'}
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
