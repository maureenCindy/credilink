import apiClient from './client'
import type { ApiResponse } from '@/types/api.types'

export interface ContactFormData {
  name: string
  email: string
  company?: string
  message: string
}

export const contactApi = {
  submit: (data: ContactFormData) =>
    apiClient.post<ApiResponse<null>>('/contact', data),
}
