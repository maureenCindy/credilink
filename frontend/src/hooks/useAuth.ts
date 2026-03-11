import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { authApi } from '@/api/auth.api'
import { useAuthStore } from '@/stores/auth.store'
import { useTenantStore } from '@/stores/tenant.store'
import { useNotificationStore } from '@/stores/notification.store'
import { queryClient } from '@/lib/query-client'
import type { SignupFormData } from '@/schemas/auth.schema'

export function useRequestOtp() {
  return useMutation({
    mutationFn: (email: string) => authApi.requestOtp(email),
    onSuccess: (response) => {
      const message = response.data?.message || 'Verification code sent to your email'
      toast.success(message)
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Failed to send verification code'
      toast.error(message)
    },
  })
}

export function useVerifyOtp() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)

  return useMutation({
    mutationFn: ({ email, code }: { email: string; code: string }) =>
      authApi.verifyOtp(email, code),
    onSuccess: (response) => {
      const { accessToken, user, tenant } = response.data.data
      setAuth(accessToken, user, tenant)
      toast.success('Welcome back!')
      navigate('/dashboard')
    },
  })
}

export function useGoogleAuth() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)

  return useMutation({
    mutationFn: (idToken: string) => authApi.googleAuth(idToken),
    onSuccess: (response) => {
      const { accessToken, user, tenant } = response.data.data
      setAuth(accessToken, user, tenant)
      toast.success('Welcome!')
      navigate('/dashboard')
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Google sign-in failed'
      toast.error(message)
    },
  })
}

export function useSignup() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)

  return useMutation({
    mutationFn: (data: SignupFormData) => authApi.signup(data),
    onSuccess: (response) => {
      const { accessToken, user, tenant } = response.data.data
      setAuth(accessToken, user, tenant)
      navigate('/dashboard')
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Signup failed'
      toast.error(message)
    },
  })
}

export function useLogout() {
  const navigate = useNavigate()
  const logout = useAuthStore((s) => s.logout)
  const clearTenant = useTenantStore((s) => s.clear)
  const clearNotifications = useNotificationStore((s) => s.clear)

  return () => {
    authApi.logout().catch(() => {})
    logout()
    clearTenant()
    clearNotifications()
    queryClient.clear()
    navigate('/')
  }
}
