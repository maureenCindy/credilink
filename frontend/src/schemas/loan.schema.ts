import { z } from 'zod'

export const createLoanSchema = z.object({
  lenderId: z.string().min(1, 'Lender is required'),
  principalAmount: z.number().positive('Principal amount must be positive'),
  currency: z.string().min(1, 'Currency is required'),
  interestRate: z.number().min(0, 'Must be at least 0').max(100, 'Must be at most 100'),
  rateFrequency: z.enum(['PA', 'PM']),
  interestModel: z.enum(
    ['COMPOUNDED_BULLET', 'NON_COMPOUND_MONTHLY', 'NON_COMPOUND_BULLET'],
    { message: 'Interest model is required' }
  ),
  repaymentPeriods: z.number().int('Must be a whole number').positive('Must be at least 1'),
  assignedRole: z.string().optional(),
  assignedOfficerId: z.string().optional(),
  notes: z.string().optional(),
})

export type CreateLoanFormData = z.infer<typeof createLoanSchema>
