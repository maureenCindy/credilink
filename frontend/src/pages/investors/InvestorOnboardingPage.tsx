import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import { createInvestorSchema, type CreateInvestorFormData } from '@/schemas/investor.schema'
import { useCreateInvestor } from '@/hooks/useInvestors'
import { InvestorForm } from '@/components/investors/InvestorForm'
import { NextOfKinForm } from '@/components/investors/NextOfKinForm'

const STEPS = ['Investor Profile', 'Next of Kin', 'Review & Submit'] as const
type Step = 0 | 1 | 2

export default function InvestorOnboardingPage() {
  const [step, setStep] = useState<Step>(0)
  const navigate = useNavigate()
  const createInvestor = useCreateInvestor()

  const {
    register,
    handleSubmit,
    trigger,
    getValues,
    formState: { errors },
  } = useForm<CreateInvestorFormData>({
    resolver: zodResolver(createInvestorSchema),
    defaultValues: {
      country: 'KE',
      currency: 'KES',
    },
  })

  const goToStep = async (target: Step) => {
    if (target > step) {
      // Validate current step before proceeding
      let valid = false
      if (step === 0) {
        valid = await trigger([
          'firstName',
          'lastName',
          'email',
          'phone',
          'idNumber',
          'physicalAddress',
          'city',
          'country',
          'currency',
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
        navigate(`/investors/${response.data.id}`)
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
      <form onSubmit={handleSubmit(onSubmit)} className="rounded-lg border bg-card p-6">
        {step === 0 && <InvestorForm register={register} errors={errors} />}

        {step === 1 && <NextOfKinForm register={register} errors={errors} />}

        {step === 2 && (
          <div className="space-y-6">
            <div>
              <h3 className="mb-3 text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Investor Details
              </h3>
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-sm">
                <div>
                  <dt className="text-muted-foreground">Name</dt>
                  <dd className="font-medium">{values.firstName} {values.lastName}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Email</dt>
                  <dd className="font-medium">{values.email}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Phone</dt>
                  <dd className="font-medium">{values.phone}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">ID Number</dt>
                  <dd className="font-medium">{values.idNumber}</dd>
                </div>
                {values.physicalAddress && (
                  <div>
                    <dt className="text-muted-foreground">Address</dt>
                    <dd className="font-medium">{values.physicalAddress}</dd>
                  </div>
                )}
                {values.city && (
                  <div>
                    <dt className="text-muted-foreground">City</dt>
                    <dd className="font-medium">{values.city}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-muted-foreground">Country</dt>
                  <dd className="font-medium">{values.country}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Currency</dt>
                  <dd className="font-medium">{values.currency}</dd>
                </div>
                {values.bankName && (
                  <div>
                    <dt className="text-muted-foreground">Bank</dt>
                    <dd className="font-medium">
                      {values.bankName}
                      {values.bankAccountNumber && ` - ${values.bankAccountNumber}`}
                    </dd>
                  </div>
                )}
                {values.taxId && (
                  <div>
                    <dt className="text-muted-foreground">Tax ID</dt>
                    <dd className="font-medium">{values.taxId}</dd>
                  </div>
                )}
              </dl>
            </div>

            <div className="border-t pt-4">
              <h3 className="mb-3 text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Next of Kin
              </h3>
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-sm">
                <div>
                  <dt className="text-muted-foreground">Full Name</dt>
                  <dd className="font-medium">{values.nextOfKin?.fullName}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Relationship</dt>
                  <dd className="font-medium">{values.nextOfKin?.relationship}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Phone</dt>
                  <dd className="font-medium">{values.nextOfKin?.phone}</dd>
                </div>
                {values.nextOfKin?.email && (
                  <div>
                    <dt className="text-muted-foreground">Email</dt>
                    <dd className="font-medium">{values.nextOfKin.email}</dd>
                  </div>
                )}
                {values.nextOfKin?.physicalAddress && (
                  <div>
                    <dt className="text-muted-foreground">Address</dt>
                    <dd className="font-medium">{values.nextOfKin.physicalAddress}</dd>
                  </div>
                )}
              </dl>
            </div>
          </div>
        )}

        {/* Error message */}
        {createInvestor.isError && (
          <p className="mt-4 text-sm text-destructive">
            {(createInvestor.error as any)?.response?.data?.message ||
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
              type="submit"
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
