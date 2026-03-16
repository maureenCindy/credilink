import { z } from 'zod'

export const nextOfKinSchema = z.object({
  fullName: z.string().min(1, 'Full name is required'),
  relationship: z.string().min(1, 'Relationship is required'),
  phone: z.string().min(1, 'Phone number is required'),
  email: z.union([z.string().email('Invalid email address'), z.literal('')]).optional(),
  physicalAddress: z.string().optional(),
})

export const paymentMethodSchema = z.object({
  method: z.string().min(1, 'Payment method is required'),
  label: z.string().min(1, 'Label is required'),
  accountName: z.string().optional(),
  accountNumber: z.string().optional(),
  bankName: z.string().optional(),
  branchCode: z.string().optional(),
  mobileProvider: z.string().optional(),
  currency: z.string().min(1, 'Currency is required'),
  isDefault: z.boolean(),
})

export const createInvestorSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  surname: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email address'),
  phone: z.string().min(1, 'Phone number is required'),
  nationalId: z.string().min(1, 'ID number is required'),
  physicalAddress: z.string().optional(),
  preferredCurrencies: z.array(z.string()).min(1, 'Select at least one currency'),
  preferredChannels: z.array(z.string()).min(1, 'Select at least one channel'),
  bankName: z.string().optional(),
  bankAccountNumber: z.string().optional(),
  bankBranchCode: z.string().optional(),
  taxId: z.string().optional(),
  nextOfKin: nextOfKinSchema,
  paymentMethods: z.array(paymentMethodSchema).optional(),
})

export const updateInvestorSchema = z.object({
  email: z.string().email('Invalid email address'),
  phone: z.string().min(1, 'Phone number is required'),
  physicalAddress: z.string().optional(),
  preferredCurrencies: z.array(z.string()).min(1, 'Select at least one currency'),
  preferredChannels: z.array(z.string()).min(1, 'Select at least one channel'),
  bankName: z.string().optional(),
  bankAccountNumber: z.string().optional(),
  bankBranchCode: z.string().optional(),
  taxId: z.string().optional(),
})

export const updateNextOfKinSchema = nextOfKinSchema

export type CreateInvestorFormData = z.infer<typeof createInvestorSchema>
export type UpdateInvestorFormData = z.infer<typeof updateInvestorSchema>
export type UpdateNextOfKinFormData = z.infer<typeof updateNextOfKinSchema>
