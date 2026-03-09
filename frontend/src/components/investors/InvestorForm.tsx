import type { UseFormRegister, FieldErrors, UseFormWatch, UseFormSetValue } from 'react-hook-form'
import type { CreateInvestorFormData } from '@/schemas/investor.schema'

const inputClassName =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

export const CURRENCIES = [
  { value: 'KES', label: 'KES - Kenyan Shilling' },
  { value: 'UGX', label: 'UGX - Ugandan Shilling' },
  { value: 'TZS', label: 'TZS - Tanzanian Shilling' },
  { value: 'USD', label: 'USD - US Dollar' },
  { value: 'EUR', label: 'EUR - Euro' },
  { value: 'GBP', label: 'GBP - British Pound' },
]

export const CHANNELS = [
  { value: 'EMAIL', label: 'Email' },
  { value: 'SMS', label: 'SMS' },
  { value: 'WHATSAPP', label: 'WhatsApp' },
]

interface InvestorFormProps {
  register: UseFormRegister<CreateInvestorFormData>
  errors: FieldErrors<CreateInvestorFormData>
  watch: UseFormWatch<CreateInvestorFormData>
  setValue: UseFormSetValue<CreateInvestorFormData>
}

function CheckboxGroup({
  options,
  selected,
  onChange,
  error,
}: {
  options: { value: string; label: string }[]
  selected: string[]
  onChange: (values: string[]) => void
  error?: string
}) {
  const toggle = (value: string) => {
    if (selected.includes(value)) {
      onChange(selected.filter((v) => v !== value))
    } else {
      onChange([...selected, value])
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const isChecked = selected.includes(opt.value)
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => toggle(opt.value)}
              className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-colors ${
                isChecked
                  ? 'border-primary bg-primary/10 text-foreground'
                  : 'border-input text-muted-foreground hover:bg-muted'
              }`}
            >
              <span
                className={`flex h-4 w-4 items-center justify-center rounded border text-xs ${
                  isChecked
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-input'
                }`}
              >
                {isChecked && '✓'}
              </span>
              {opt.label}
            </button>
          )
        })}
      </div>
      {error && <p className="mt-1.5 text-sm text-destructive">{error}</p>}
    </div>
  )
}

export function InvestorForm({ register, errors, watch, setValue }: InvestorFormProps) {
  const selectedCurrencies = watch('preferredCurrencies') ?? []
  const selectedChannels = watch('preferredChannels') ?? []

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
          <label htmlFor="surname" className="text-sm font-medium">
            Last Name <span className="text-destructive">*</span>
          </label>
          <input
            id="surname"
            type="text"
            {...register('surname')}
            className={inputClassName}
            placeholder="Doe"
          />
          {errors.surname && (
            <p className="text-sm text-destructive">{errors.surname.message}</p>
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
        <label htmlFor="nationalId" className="text-sm font-medium">
          ID Number <span className="text-destructive">*</span>
        </label>
        <input
          id="nationalId"
          type="text"
          {...register('nationalId')}
          className={inputClassName}
          placeholder="National ID or Passport number"
        />
        {errors.nationalId && (
          <p className="text-sm text-destructive">{errors.nationalId.message}</p>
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

      <div className="space-y-2">
        <label className="text-sm font-medium">
          Currencies <span className="text-destructive">*</span>
        </label>
        <p className="text-xs text-muted-foreground">
          Select the currencies this investor can transact in.
        </p>
        <CheckboxGroup
          options={CURRENCIES}
          selected={selectedCurrencies}
          onChange={(vals) => setValue('preferredCurrencies', vals, { shouldValidate: true })}
          error={errors.preferredCurrencies?.message}
        />
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">
          Notification Channels <span className="text-destructive">*</span>
        </label>
        <p className="text-xs text-muted-foreground">
          Select how this investor prefers to receive communications.
        </p>
        <CheckboxGroup
          options={CHANNELS}
          selected={selectedChannels}
          onChange={(vals) => setValue('preferredChannels', vals, { shouldValidate: true })}
          error={errors.preferredChannels?.message}
        />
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
