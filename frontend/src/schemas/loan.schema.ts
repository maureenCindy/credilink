import { z } from 'zod'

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
  interestRate: z.number().min(0, 'Must be at least 0').max(100, 'Must be at most 100').optional(),
  principalAmount: z.number().positive('Principal amount must be positive'),
  tenorMonths: z.number().int().positive('Loan term must be at least 1 month').optional(),
  disbursementDate: z.string().optional(),
  currency: z.string().min(1),
  // Step 3: Assignment
  assignedOfficerId: z.string().optional(),
  notes: z.string().optional(),
  // Legacy — kept for backward compat but not used in new form
  interestModel: z.enum(['COMPOUNDED_BULLET', 'NON_COMPOUND_MONTHLY', 'NON_COMPOUND_BULLET']).optional(),
  repaymentPeriods: z.number().int().positive().optional(),
}).refine(
  (data) => {
    // Either product selected OR manual fields filled
    if (data.loanProductId) return true
    return data.interestMethod && data.paymentFrequency && data.principalPaymentType && data.interestRate != null && data.tenorMonths != null
  },
  { message: 'Select a loan product or fill in all loan term fields', path: ['interestMethod'] }
)

export type CreateLoanFormData = z.infer<typeof createLoanSchema>
