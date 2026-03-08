import type { UseFormRegister, FieldErrors } from 'react-hook-form'
import type { CreateInvestorFormData } from '@/schemas/investor.schema'

const inputClassName =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

interface NextOfKinFormProps {
  register: UseFormRegister<CreateInvestorFormData>
  errors: FieldErrors<CreateInvestorFormData>
}

export function NextOfKinForm({ register, errors }: NextOfKinFormProps) {
  const nokErrors = errors.nextOfKin

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label htmlFor="nok-fullName" className="text-sm font-medium">
          Full Name <span className="text-destructive">*</span>
        </label>
        <input
          id="nok-fullName"
          type="text"
          {...register('nextOfKin.fullName')}
          className={inputClassName}
          placeholder="Full name of next of kin"
        />
        {nokErrors?.fullName && (
          <p className="text-sm text-destructive">{nokErrors.fullName.message}</p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="nok-relationship" className="text-sm font-medium">
            Relationship <span className="text-destructive">*</span>
          </label>
          <input
            id="nok-relationship"
            type="text"
            {...register('nextOfKin.relationship')}
            className={inputClassName}
            placeholder="e.g. Spouse, Sibling, Parent"
          />
          {nokErrors?.relationship && (
            <p className="text-sm text-destructive">{nokErrors.relationship.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="nok-phone" className="text-sm font-medium">
            Phone <span className="text-destructive">*</span>
          </label>
          <input
            id="nok-phone"
            type="tel"
            {...register('nextOfKin.phone')}
            className={inputClassName}
            placeholder="+254700000000"
          />
          {nokErrors?.phone && (
            <p className="text-sm text-destructive">{nokErrors.phone.message}</p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="nok-email" className="text-sm font-medium">
          Email
        </label>
        <input
          id="nok-email"
          type="email"
          {...register('nextOfKin.email')}
          className={inputClassName}
          placeholder="Optional email address"
        />
        {nokErrors?.email && (
          <p className="text-sm text-destructive">{nokErrors.email.message}</p>
        )}
      </div>

      <div className="space-y-2">
        <label htmlFor="nok-physicalAddress" className="text-sm font-medium">
          Physical Address
        </label>
        <input
          id="nok-physicalAddress"
          type="text"
          {...register('nextOfKin.physicalAddress')}
          className={inputClassName}
          placeholder="Residential address"
        />
      </div>
    </div>
  )
}
