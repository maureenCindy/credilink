import { z } from 'zod'

export const nextOfKinSchema = z.object({
  fullName: z.string().min(1, 'Full name is required'),
  relationship: z.string().min(1, 'Relationship is required'),
  phone: z.string().min(1, 'Phone number is required'),
  email: z.string().email('Invalid email address').optional().or(z.literal('')),
  physicalAddress: z.string().optional(),
})

export const createInvestorSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email address'),
  phone: z.string().min(1, 'Phone number is required'),
  idNumber: z.string().min(1, 'ID number is required'),
  physicalAddress: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  currency: z.string().optional(),
  bankName: z.string().optional(),
  bankAccountNumber: z.string().optional(),
  bankBranchCode: z.string().optional(),
  taxId: z.string().optional(),
  nextOfKin: nextOfKinSchema,
})

export const updateNextOfKinSchema = nextOfKinSchema

export type CreateInvestorFormData = z.infer<typeof createInvestorSchema>
export type UpdateNextOfKinFormData = z.infer<typeof updateNextOfKinSchema>
