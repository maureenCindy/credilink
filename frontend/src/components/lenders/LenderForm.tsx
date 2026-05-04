import type { UseFormRegister, FieldErrors, UseFormWatch, UseFormSetValue } from 'react-hook-form'
import type { CreateLenderFormData } from '@/schemas/lender.schema'
import { inputClassName } from '@/lib/styles'

interface LenderFormProps {
  register: UseFormRegister<CreateLenderFormData>
  errors: FieldErrors<CreateLenderFormData>
  watch: UseFormWatch<CreateLenderFormData>
  setValue: UseFormSetValue<CreateLenderFormData>
}

export function LenderForm({ register, errors, watch, setValue }: LenderFormProps) {
  const lenderType = watch('lenderType') ?? 'INDIVIDUAL'
  const isCorporate = lenderType === 'CORPORATE'

  return (
    <div className="space-y-5">
      {/* Lender type toggle */}
      <div className="space-y-2">
        <label className="text-sm font-medium">Lender Type</label>
        <div className="flex gap-2">
          {(['INDIVIDUAL', 'CORPORATE'] as const).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setValue('lenderType', type)}
              className={`rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${
                lenderType === type
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-input text-muted-foreground hover:bg-muted'
              }`}
            >
              {type === 'INDIVIDUAL' ? 'Individual' : 'Corporate'}
            </button>
          ))}
        </div>
      </div>

      {/* Company name — corporate only */}
      {isCorporate && (
        <div className="space-y-2">
          <label htmlFor="companyName" className="text-sm font-medium">
            Company Name <span className="text-destructive" aria-hidden="true">*</span>
          </label>
          <input
            id="companyName"
            type="text"
            aria-required="true"
            autoComplete="organization"
            {...register('companyName')}
            className={inputClassName}
            placeholder="Acme Holdings Ltd"
          />
          {errors.companyName && <p className="text-sm text-destructive">{errors.companyName.message}</p>}
        </div>
      )}

      {/* Name fields */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="firstName" className="text-sm font-medium">
            {isCorporate ? 'Contact First Name' : 'First Name'} <span className="text-destructive" aria-hidden="true">*</span>
          </label>
          <input
            id="firstName"
            type="text"
            aria-required="true"
            autoComplete={isCorporate ? 'off' : 'given-name'}
            {...register('firstName')}
            className={inputClassName}
            placeholder="John"
          />
          {errors.firstName && <p className="text-sm text-destructive">{errors.firstName.message}</p>}
        </div>

        <div className="space-y-2">
          <label htmlFor="surname" className="text-sm font-medium">
            {isCorporate ? 'Contact Surname' : 'Surname'} <span className="text-destructive" aria-hidden="true">*</span>
          </label>
          <input
            id="surname"
            type="text"
            aria-required="true"
            autoComplete={isCorporate ? 'off' : 'family-name'}
            {...register('surname')}
            className={inputClassName}
            placeholder="Doe"
          />
          {errors.surname && <p className="text-sm text-destructive">{errors.surname.message}</p>}
        </div>
      </div>

      {/* Contact */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="email" className="text-sm font-medium">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            {...register('email')}
            className={inputClassName}
            placeholder="john@example.com"
          />
          {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
        </div>

        <div className="space-y-2">
          <label htmlFor="phone" className="text-sm font-medium">Phone</label>
          <input
            id="phone"
            type="tel"
            autoComplete="tel"
            {...register('phone')}
            className={inputClassName}
            placeholder="+254700000000"
          />
        </div>
      </div>

      {/* ID / Registration number */}
      <div className="space-y-2">
        <label htmlFor="idNumber" className="text-sm font-medium">
          {isCorporate ? 'Registration Number' : 'ID Number'}
        </label>
        <input
          id="idNumber"
          type="text"
          maxLength={50}
          autoComplete="off"
          {...register('idNumber')}
          className={inputClassName}
          placeholder={isCorporate ? 'Company registration number' : 'National ID or passport number'}
        />
        {errors.idNumber && <p className="text-sm text-destructive">{errors.idNumber.message}</p>}
      </div>

      {/* Address */}
      <div className="space-y-2">
        <label htmlFor="address" className="text-sm font-medium">
          {isCorporate ? 'Registered Address' : 'Address'}
        </label>
        <input
          id="address"
          type="text"
          autoComplete="street-address"
          {...register('address')}
          className={inputClassName}
          placeholder="Street address"
        />
      </div>
    </div>
  )
}
