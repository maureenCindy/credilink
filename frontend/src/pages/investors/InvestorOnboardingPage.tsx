import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import { Pencil } from 'lucide-react'
import { createInvestorSchema, type CreateInvestorFormData } from '@/schemas/investor.schema'
import { useCreateInvestor } from '@/hooks/useInvestors'
import { InvestorForm } from '@/components/investors/InvestorForm'
import { NextOfKinForm } from '@/components/investors/NextOfKinForm'

function ReviewField({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium">{value || '-'}</dd>
    </div>
  )
}

function ReviewTagList({ label, items }: { label: string; items?: string[] }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-1 flex flex-wrap gap-1.5">
        {items && items.length > 0 ? (
          items.map((item) => (
            <span
              key={item}
              className="inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
            >
              {item}
            </span>
          ))
        ) : (
          <span className="font-medium">-</span>
        )}
      </dd>
    </div>
  )
}

const STEPS = ['Investor Profile', 'Next of Kin', 'Review & Submit'] as const
type Step = 0 | 1 | 2

interface InvestorOnboardingProps {
  onComplete?: () => void
}

export default function InvestorOnboardingPage({ onComplete }: InvestorOnboardingProps = {}) {
  const [step, setStep] = useState<Step>(0)
  const navigate = useNavigate()
  const createInvestor = useCreateInvestor()

  const {
    register,
    handleSubmit,
    trigger,
    getValues,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CreateInvestorFormData>({
    resolver: zodResolver(createInvestorSchema),
    defaultValues: {
      preferredCurrencies: ['KES'],
      preferredChannels: ['EMAIL'],
    },
  })

  const goToStep = async (target: Step) => {
    if (target > step) {
      // Validate current step before proceeding
      let valid = false
      if (step === 0) {
        valid = await trigger([
          'firstName',
          'surname',
          'email',
          'phone',
          'nationalId',
          'physicalAddress',
          'preferredCurrencies',
          'preferredChannels',
          'bankName',
          'bankAccountNumber',
          'bankBranchCode',
          'taxId',
        ])
      } else if (step === 1) {
        valid = await trigger([
          'nextOfKin.fullName',
          'nextOfKin.relationship',
          'nextOfKin.phone',
          'nextOfKin.email',
          'nextOfKin.physicalAddress',
        ])
      }
      if (!valid) return
    }
    setStep(target)
  }

  const onSubmit = (data: CreateInvestorFormData) => {
    createInvestor.mutate(data, {
      onSuccess: (response) => {
        if (onComplete) {
          onComplete()
        } else {
          navigate(`/investors/${response.data.id}`)
        }
      },
    })
  }

  const values = getValues()

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Onboard New Investor</h1>
        <p className="text-muted-foreground">
          Complete the following steps to register a new investor
        </p>
      </div>

      {/* Step Indicators */}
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
            <span
              className={`text-sm ${
                index === step ? 'font-medium' : 'text-muted-foreground'
              }`}
            >
              {label}
            </span>
            {index < STEPS.length - 1 && (
              <div className="mx-2 h-px w-8 bg-border" />
            )}
          </div>
        ))}
      </div>

      {/* Form */}
      <form onSubmit={(e) => e.preventDefault()} className="rounded-lg border bg-card p-6">
        {step === 0 && (
          <InvestorForm register={register} errors={errors} watch={watch} setValue={setValue} />
        )}

        {step === 1 && <NextOfKinForm register={register} errors={errors} />}

        {step === 2 && (
          <div className="space-y-6">
            <div className="rounded-md border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
              Please review the details below before submitting. Click <strong>Edit</strong> on any section to make changes.
            </div>

            <div>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                  Investor Details
                </h3>
                <button
                  type="button"
                  onClick={() => setStep(0)}
                  className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/10 transition-colors"
                >
                  <Pencil className="h-3 w-3" />
                  Edit
                </button>
              </div>
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-sm">
                <ReviewField label="Name" value={`${values.firstName} ${values.surname}`} />
                <ReviewField label="Email" value={values.email} />
                <ReviewField label="Phone" value={values.phone} />
                <ReviewField label="ID Number" value={values.nationalId} />
                {values.physicalAddress && (
                  <ReviewField label="Address" value={values.physicalAddress} />
                )}
                <ReviewTagList label="Currencies" items={values.preferredCurrencies} />
                <ReviewTagList label="Notification Channels" items={values.preferredChannels} />
                {values.bankName && (
                  <ReviewField
                    label="Bank"
                    value={`${values.bankName}${values.bankAccountNumber ? ` - ${values.bankAccountNumber}` : ''}`}
                  />
                )}
                {values.taxId && <ReviewField label="Tax ID" value={values.taxId} />}
              </dl>
            </div>

            <div className="border-t pt-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                  Next of Kin
                </h3>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/10 transition-colors"
                >
                  <Pencil className="h-3 w-3" />
                  Edit
                </button>
              </div>
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-sm">
                <ReviewField label="Full Name" value={values.nextOfKin?.fullName} />
                <ReviewField label="Relationship" value={values.nextOfKin?.relationship} />
                <ReviewField label="Phone" value={values.nextOfKin?.phone} />
                {values.nextOfKin?.email && (
                  <ReviewField label="Email" value={values.nextOfKin.email} />
                )}
                {values.nextOfKin?.physicalAddress && (
                  <ReviewField label="Address" value={values.nextOfKin.physicalAddress} />
                )}
              </dl>
            </div>
          </div>
        )}

        {/* Error message */}
        {createInvestor.isError && (
          <p className="mt-4 text-sm text-destructive">
            {(createInvestor.error as any)?.response?.data?.message ||
              (createInvestor.error as any)?.message ||
              'Failed to create investor. Please try again.'}
          </p>
        )}

        {/* Navigation Buttons */}
        <div className="mt-6 flex justify-between border-t pt-4">
          <button
            type="button"
            onClick={() => step > 0 && setStep((step - 1) as Step)}
            disabled={step === 0}
            className="inline-flex h-10 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted disabled:opacity-50"
          >
            Back
          </button>

          {step < 2 ? (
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
              disabled={createInvestor.isPending}
              className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {createInvestor.isPending ? 'Creating...' : 'Create Investor'}
            </button>
          )}
        </div>
      </form>
    </div>
  )
}
