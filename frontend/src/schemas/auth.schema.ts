import { z } from 'zod'

export const otpRequestSchema = z.object({
  email: z.string().email('Invalid email address'),
})
export type OtpRequestFormData = z.infer<typeof otpRequestSchema>

export const otpVerifySchema = z.object({
  email: z.string().email(),
  code: z.string().length(6, 'Code must be 6 digits'),
})
export type OtpVerifyFormData = z.infer<typeof otpVerifySchema>

export const signupSchema = z.object({
  orgName: z.string().min(2, 'Organization name must be at least 2 characters'),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email address'),
})
export type SignupFormData = z.infer<typeof signupSchema>

export const acceptInviteSchema = z.object({
  token: z.string(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
})
export type AcceptInviteFormData = z.infer<typeof acceptInviteSchema>
