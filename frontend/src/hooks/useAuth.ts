import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { authApi } from '@/api/auth.api'
import { getErrorMessage } from '@/lib/api-error'
import { useAuthStore } from '@/stores/auth.store'
import { useTenantStore } from '@/stores/tenant.store'
import { useNotificationStore } from '@/stores/notification.store'
import { queryClient } from '@/lib/query-client'
import type { SignupFormData } from '@/schemas/auth.schema'
import type { User, TenantInfo } from '@/types/auth.types'

/**
 * Determines where to navigate after successful authentication.
 * OWNER users who haven't completed onboarding go to /onboarding.
 * Everyone else goes to /dashboard.
 */
function getPostLoginPath(user: User, tenant: TenantInfo): string {
  if (user.role !== 'OWNER') return '/dashboard'
  if (tenant.onboardingCompleted) return '/dashboard'
  return '/onboarding'
}

export function useRequestOtp() {
  return useMutation({
    mutationFn: (email: string) => authApi.requestOtp(email),
    onSuccess: (response) => {
      const message = response.data?.message || 'Verification code sent to your email'
      toast.success(message)
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to send verification code'))
    },
  })
}

export function useVerifyOtp() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)

  return useMutation({
    mutationFn: ({ email, code, tenantId }: { email: string; code: string; tenantId?: string }) =>
      authApi.verifyOtp(email, code, tenantId),
    onSuccess: (response) => {
      const { accessToken, user, tenant } = response.data.data
      setAuth(accessToken, user, tenant)
      toast.success('Welcome back!')
      navigate(getPostLoginPath(user, tenant))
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
      navigate(getPostLoginPath(user, tenant))
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Google sign-in failed'))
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
      // New signups always go to onboarding
      navigate(user.role === 'OWNER' ? '/onboarding' : '/dashboard')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Signup failed'))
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
