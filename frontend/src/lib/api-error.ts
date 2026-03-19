import { AxiosError } from 'axios'

interface ApiErrorData {
  message: string
  errors?: Record<string, string[]>
}

export function getErrorMessage(error: unknown, fallback = 'An error occurred'): string {
  if (error instanceof AxiosError) {
    const data = error.response?.data as ApiErrorData | undefined
    if (data?.message) return data.message
  }
  if (error instanceof Error) return error.message
  return fallback
}
