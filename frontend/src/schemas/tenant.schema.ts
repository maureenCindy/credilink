import { z } from 'zod'

export const tenantSettingsSchema = z.object({
  name: z.string().min(2, 'Organization name must be at least 2 characters'),
  defaultCurrency: z.string().min(3, 'Currency is required').max(3),
  timezone: z.string().optional(),
})

export type TenantSettingsFormData = z.infer<typeof tenantSettingsSchema>
