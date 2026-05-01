import { z } from 'zod'

/**
 * `setValueAs` shapes the data flowing INTO Zod. Because we transform empty strings to
 * `undefined` at the form layer (see CreateLoanPage), required-but-numeric fields surface as
 * `undefined` rather than `0` when the user clears them. The custom error messages below
 * make those undefined cases read naturally instead of "Expected number, received undefined".
 */
export const createLoanSchema = z.object({
  // Step 1: Lender
  lenderId: z.string().min(1, 'Lender is required'),

  // Step 2: Loan Terms
  loanProductId: z.string().optional(),
  interestMethod: z.enum(['SIMPLE', 'COMPOUND']).optional(),
  compoundingFrequency: z.enum(['MONTHLY', 'QUARTERLY', 'YEARLY']).optional(),
  rateFrequency: z.enum(['PA', 'PM']).optional(),
  paymentFrequency: z.enum(['WEEKLY', 'BI_WEEKLY', 'MONTHLY', 'QUARTERLY', 'SEMI_ANNUALLY', 'ANNUALLY', 'BULLET']).optional(),
  principalPaymentType: z.enum(['AMORTIZED', 'EQUAL_PRINCIPAL', 'BULLET', 'INTEREST_ONLY']).optional(),
  interestRate: z.number({ error: 'Interest rate must be a number' })
    .min(0, 'Must be at least 0').max(100, 'Must be at most 100').optional(),
  principalAmount: z.number({ error: 'Principal amount is required' })
    .positive('Principal amount must be positive'),
  tenorMonths: z.number({ error: 'Loan term must be a whole number of months' })
    .int().positive('Loan term must be at least 1 month').optional(),
  disbursementDate: z.string().optional(),
  currency: z.string().min(1, 'Currency is required'),

  // Step 3: Assignment
  assignedOfficerId: z.string().optional(),
  notes: z.string().optional(),
}).superRefine((data, ctx) => {
  // Manual configuration path (no product template) requires each of these fields. Attach the
  // error to the specific missing field so the message renders under the right input — the
  // previous refine variant dumped one cross-field error onto `interestMethod`, which fired
  // the moment the user touched that input even if their actual problem was elsewhere.
  if (data.loanProductId) return
  if (!data.interestMethod) ctx.addIssue({ code: 'custom', path: ['interestMethod'], message: 'Interest method is required' })
  if (!data.paymentFrequency) ctx.addIssue({ code: 'custom', path: ['paymentFrequency'], message: 'Repayment frequency is required' })
  if (!data.principalPaymentType) ctx.addIssue({ code: 'custom', path: ['principalPaymentType'], message: 'Principal payment type is required' })
  if (data.interestRate == null) ctx.addIssue({ code: 'custom', path: ['interestRate'], message: 'Interest rate is required' })
  if (data.tenorMonths == null) ctx.addIssue({ code: 'custom', path: ['tenorMonths'], message: 'Loan term is required' })
})

export type CreateLoanFormData = z.infer<typeof createLoanSchema>
