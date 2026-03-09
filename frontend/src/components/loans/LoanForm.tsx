import type { UseFormRegister, FieldErrors } from 'react-hook-form'
import type { CreateLoanFormData } from '@/schemas/loan.schema'
import type { Investor } from '@/types/investor.types'

const inputClass =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

const INTEREST_MODELS = [
  {
    value: 'COMPOUNDED_BULLET',
    label: 'Compounded Bullet',
    description: 'Interest compounds over the term and is paid in full at maturity along with principal.',
  },
  {
    value: 'NON_COMPOUND_MONTHLY',
    label: 'Non-Compound Monthly',
    description: 'Simple interest calculated on principal, with equal monthly repayments.',
  },
  {
    value: 'NON_COMPOUND_BULLET',
    label: 'Non-Compound Bullet',
    description: 'Simple interest on principal, with full principal and interest due at maturity.',
  },
] as const

interface LoanFormProps {
  register: UseFormRegister<CreateLoanFormData>
  errors: FieldErrors<CreateLoanFormData>
  investors?: Investor[]
  investorsLoading?: boolean
}

export function LoanForm({ register, errors, investors = [], investorsLoading }: LoanFormProps) {
  return (
    <div className="space-y-6">
      {/* Investor */}
      <div className="space-y-2">
        <label htmlFor="investorId" className="text-sm font-medium">
          Investor <span className="text-destructive">*</span>
        </label>
        <select
          id="investorId"
          {...register('investorId')}
          className={inputClass}
          disabled={investorsLoading}
        >
          <option value="">
            {investorsLoading ? 'Loading investors...' : 'Select an investor'}
          </option>
          {investors.map((investor) => (
            <option key={investor.id} value={investor.id}>
              {investor.firstName} {investor.surname} — {investor.investorCode}
            </option>
          ))}
        </select>
        {errors.investorId && (
          <p className="text-sm text-destructive">{errors.investorId.message}</p>
        )}
      </div>

      {/* Principal, Proceeds & Currency */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <label htmlFor="principalAmount" className="text-sm font-medium">
            Principal Amount <span className="text-destructive">*</span>
          </label>
          <input
            id="principalAmount"
            type="number"
            step="0.01"
            {...register('principalAmount', { valueAsNumber: true })}
            className={inputClass}
            placeholder="e.g. 500000"
          />
          {errors.principalAmount && (
            <p className="text-sm text-destructive">{errors.principalAmount.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="proceeds" className="text-sm font-medium">
            Proceeds <span className="text-destructive">*</span>
          </label>
          <input
            id="proceeds"
            type="number"
            step="0.01"
            {...register('proceeds', { valueAsNumber: true })}
            className={inputClass}
            placeholder="e.g. 500000"
          />
          {errors.proceeds && (
            <p className="text-sm text-destructive">{errors.proceeds.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="currency" className="text-sm font-medium">
            Currency <span className="text-destructive">*</span>
          </label>
          <input
            id="currency"
            type="text"
            {...register('currency')}
            className={inputClass}
            placeholder="KES"
          />
          {errors.currency && (
            <p className="text-sm text-destructive">{errors.currency.message}</p>
          )}
        </div>
      </div>

      {/* Interest Rate & Repayment Periods */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="interestRate" className="text-sm font-medium">
            Interest Rate (%) <span className="text-destructive">*</span>
          </label>
          <input
            id="interestRate"
            type="number"
            step="0.01"
            {...register('interestRate', { valueAsNumber: true })}
            className={inputClass}
            placeholder="e.g. 12.5"
          />
          {errors.interestRate && (
            <p className="text-sm text-destructive">{errors.interestRate.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="repaymentPeriods" className="text-sm font-medium">
            Repayment Periods (months) <span className="text-destructive">*</span>
          </label>
          <input
            id="repaymentPeriods"
            type="number"
            {...register('repaymentPeriods', { valueAsNumber: true })}
            className={inputClass}
            placeholder="e.g. 12"
          />
          {errors.repaymentPeriods && (
            <p className="text-sm text-destructive">{errors.repaymentPeriods.message}</p>
          )}
        </div>
      </div>

      {/* Disbursement Date & Maturity Date */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="disbursementDate" className="text-sm font-medium">
            Disbursement Date <span className="text-destructive">*</span>
          </label>
          <input
            id="disbursementDate"
            type="date"
            {...register('disbursementDate')}
            className={inputClass}
          />
          {errors.disbursementDate && (
            <p className="text-sm text-destructive">{errors.disbursementDate.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="maturityDate" className="text-sm font-medium">
            Maturity Date <span className="text-destructive">*</span>
          </label>
          <input
            id="maturityDate"
            type="date"
            {...register('maturityDate')}
            className={inputClass}
          />
          {errors.maturityDate && (
            <p className="text-sm text-destructive">{errors.maturityDate.message}</p>
          )}
        </div>
      </div>

      {/* Interest Model */}
      <div className="space-y-3">
        <span className="text-sm font-medium">Interest Model</span>
        <div className="grid gap-3 sm:grid-cols-3">
          {INTEREST_MODELS.map((model) => (
            <label
              key={model.value}
              className="flex cursor-pointer flex-col rounded-lg border border-input p-4 transition-colors hover:bg-accent has-checked:border-primary has-checked:bg-primary/5"
            >
              <div className="flex items-center gap-2">
                <input
                  type="radio"
                  value={model.value}
                  {...register('interestModel')}
                  className="h-4 w-4 text-primary accent-primary"
                />
                <span className="text-sm font-medium">{model.label}</span>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {model.description}
              </p>
            </label>
          ))}
        </div>
        {errors.interestModel && (
          <p className="text-sm text-destructive">{errors.interestModel.message}</p>
        )}
      </div>

      {/* Notes */}
      <div className="space-y-2">
        <label htmlFor="notes" className="text-sm font-medium">
          Notes (optional)
        </label>
        <textarea
          id="notes"
          rows={3}
          {...register('notes')}
          className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          placeholder="Additional notes about this loan"
        />
        {errors.notes && (
          <p className="text-sm text-destructive">{errors.notes.message}</p>
        )}
      </div>
    </div>
  )
}
