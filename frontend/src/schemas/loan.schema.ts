import { z } from 'zod'

export const createLoanSchema = z.object({
  investorId: z.string().min(1, 'Investor is required'),
  principalAmount: z.number().positive('Principal amount must be positive'),
  currency: z.string().min(1, 'Currency is required'),
  interestRate: z
    .number()
    .min(0, 'Interest rate must be at least 0')
    .max(100, 'Interest rate must be at most 100'),
  rateFrequency: z.enum(['PA', 'PM']),
  interestModel: z.enum(
    ['COMPOUNDED_BULLET', 'NON_COMPOUND_MONTHLY', 'NON_COMPOUND_BULLET'],
    { message: 'Interest model is required' }
  ),
  repaymentPeriods: z
    .number()
    .int('Must be a whole number')
    .positive('Must be at least 1'),
  disbursementDate: z.string().min(1, 'Disbursement date is required'),
  maturityDate: z.string().min(1, 'Maturity date is required'),
  assignedOfficerId: z.string().optional(),
  notes: z.string().optional(),
})
export type CreateLoanFormData = z.infer<typeof createLoanSchema>
