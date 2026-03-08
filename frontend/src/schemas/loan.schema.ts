import { z } from 'zod'

export const createLoanSchema = z.object({
  investorId: z.string().uuid('Invalid investor ID'),
  principalAmount: z.number().positive('Principal amount must be positive'),
  currency: z.string().min(1, 'Currency is required'),
  interestRate: z
    .number()
    .min(0, 'Interest rate must be at least 0')
    .max(100, 'Interest rate must be at most 100'),
  interestModel: z.enum(
    ['COMPOUNDED_BULLET', 'NON_COMPOUND_MONTHLY', 'NON_COMPOUND_BULLET'],
    { message: 'Interest model is required' }
  ),
  durationMonths: z
    .number()
    .int('Duration must be a whole number')
    .positive('Duration must be at least 1 month'),
  startDate: z.string().min(1, 'Start date is required'),
  notes: z.string().optional(),
})
export type CreateLoanFormData = z.infer<typeof createLoanSchema>
