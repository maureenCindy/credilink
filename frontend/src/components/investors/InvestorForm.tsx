import type { UseFormRegister, FieldErrors } from 'react-hook-form'
import type { CreateInvestorFormData } from '@/schemas/investor.schema'

const inputClassName =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

const COUNTRIES = [
  { value: 'KE', label: 'Kenya' },
  { value: 'UG', label: 'Uganda' },
  { value: 'TZ', label: 'Tanzania' },
  { value: 'RW', label: 'Rwanda' },
  { value: 'NG', label: 'Nigeria' },
  { value: 'ZA', label: 'South Africa' },
  { value: 'GH', label: 'Ghana' },
]

const CURRENCIES = [
  { value: 'KES', label: 'KES - Kenyan Shilling' },
  { value: 'UGX', label: 'UGX - Ugandan Shilling' },
  { value: 'TZS', label: 'TZS - Tanzanian Shilling' },
  { value: 'USD', label: 'USD - US Dollar' },
  { value: 'EUR', label: 'EUR - Euro' },
  { value: 'GBP', label: 'GBP - British Pound' },
]

interface InvestorFormProps {
  register: UseFormRegister<CreateInvestorFormData>
  errors: FieldErrors<CreateInvestorFormData>
}

export function InvestorForm({ register, errors }: InvestorFormProps) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="firstName" className="text-sm font-medium">
            First Name <span className="text-destructive">*</span>
          </label>
          <input
            id="firstName"
            type="text"
            {...register('firstName')}
            className={inputClassName}
            placeholder="John"
          />
          {errors.firstName && (
            <p className="text-sm text-destructive">{errors.firstName.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="lastName" className="text-sm font-medium">
            Last Name <span className="text-destructive">*</span>
          </label>
          <input
            id="lastName"
            type="text"
            {...register('lastName')}
            className={inputClassName}
            placeholder="Doe"
          />
          {errors.lastName && (
            <p className="text-sm text-destructive">{errors.lastName.message}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="email" className="text-sm font-medium">
            Email <span className="text-destructive">*</span>
          </label>
          <input
            id="email"
            type="email"
            {...register('email')}
            className={inputClassName}
            placeholder="john@example.com"
          />
          {errors.email && (
            <p className="text-sm text-destructive">{errors.email.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="phone" className="text-sm font-medium">
            Phone <span className="text-destructive">*</span>
          </label>
          <input
            id="phone"
            type="tel"
            {...register('phone')}
            className={inputClassName}
            placeholder="+254700000000"
          />
          {errors.phone && (
            <p className="text-sm text-destructive">{errors.phone.message}</p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="idNumber" className="text-sm font-medium">
          ID Number <span className="text-destructive">*</span>
        </label>
        <input
          id="idNumber"
          type="text"
          {...register('idNumber')}
          className={inputClassName}
          placeholder="National ID or Passport number"
        />
        {errors.idNumber && (
          <p className="text-sm text-destructive">{errors.idNumber.message}</p>
        )}
      </div>

      <div className="space-y-2">
        <label htmlFor="physicalAddress" className="text-sm font-medium">
          Physical Address
        </label>
        <input
          id="physicalAddress"
          type="text"
          {...register('physicalAddress')}
          className={inputClassName}
          placeholder="Street address"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <label htmlFor="city" className="text-sm font-medium">
            City
          </label>
          <input
            id="city"
            type="text"
            {...register('city')}
            className={inputClassName}
            placeholder="Nairobi"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="country" className="text-sm font-medium">
            Country
          </label>
          <select id="country" {...register('country')} className={inputClassName}>
            {COUNTRIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <label htmlFor="currency" className="text-sm font-medium">
            Currency
          </label>
          <select id="currency" {...register('currency')} className={inputClassName}>
            {CURRENCIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="border-t pt-4">
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          Banking Details
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <label htmlFor="bankName" className="text-sm font-medium">
              Bank Name
            </label>
            <input
              id="bankName"
              type="text"
              {...register('bankName')}
              className={inputClassName}
              placeholder="Bank name"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="bankAccountNumber" className="text-sm font-medium">
              Account Number
            </label>
            <input
              id="bankAccountNumber"
              type="text"
              {...register('bankAccountNumber')}
              className={inputClassName}
              placeholder="Account number"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="bankBranchCode" className="text-sm font-medium">
              Branch Code
            </label>
            <input
              id="bankBranchCode"
              type="text"
              {...register('bankBranchCode')}
              className={inputClassName}
              placeholder="Branch code"
            />
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="taxId" className="text-sm font-medium">
          Tax ID / KRA PIN
        </label>
        <input
          id="taxId"
          type="text"
          {...register('taxId')}
          className={inputClassName}
          placeholder="Tax identification number"
        />
      </div>
    </div>
  )
}
