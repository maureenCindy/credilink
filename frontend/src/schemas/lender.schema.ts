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

export const createLenderSchema = z.object({
  lenderType: z.enum(['INDIVIDUAL', 'CORPORATE']),
  firstName: z.string().min(1, 'First name is required'),
  surname: z.string().min(1, 'Last name is required'),
  companyName: z.string().optional(),
  // Backend column is length=50. Mirror so the user sees the cap before submit instead of a
  // generic 400 from the server.
  idNumber: z.string().max(50, 'ID/Registration number must be 50 characters or fewer').optional(),
  email: z.union([z.string().email('Invalid email'), z.literal('')]).optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  paymentInstructionReference: z.string().max(120).optional(),
  paymentInstructionNotes: z.string().max(2000).optional(),
  nextOfKin: nextOfKinSchema.optional(),
  paymentMethods: z.array(paymentMethodSchema).optional(),
})
// CORPORATE lenders must have a companyName — the form labels it as required (asterisk) but
// the base shape leaves it optional so INDIVIDUAL submissions don't have to fill it. Refine
// adds the conditional rule and surfaces a typed error on the right field.
.superRefine((data, ctx) => {
  if (data.lenderType === 'CORPORATE' && !data.companyName?.trim()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['companyName'],
      message: 'Company name is required for corporate lenders',
    })
  }
})

export const updateNextOfKinSchema = nextOfKinSchema

export type CreateLenderFormData = z.infer<typeof createLenderSchema>
export type UpdateNextOfKinFormData = z.infer<typeof updateNextOfKinSchema>
