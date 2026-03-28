import axios from 'axios'
import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { authApi } from '@/api/auth.api'
import { getErrorMessage } from '@/lib/api-error'
import { useAuthStore } from '@/stores/auth.store'
import { usePortfolioStore } from '@/stores/portfolio.store'
import { useTenantStore } from '@/stores/tenant.store'
import { useNotificationStore } from '@/stores/notification.store'
import { queryClient } from '@/lib/query-client'
import type { SignupFormData } from '@/schemas/auth.schema'
import type { User, TenantInfo } from '@/types/auth.types'

const API_URL = import.meta.env.VITE_API_URL || ''

/**
 * Fetches the post-login destination from the backend.
 * Backend checks portfolio memberships and returns the right path.
 */
async function getPostLoginPath(accessToken: string): Promise<string> {
  try {
    const headers = { Authorization: `Bearer ${accessToken}` }
    const res = await axios.get(`${API_URL}/api/v1/portfolios/login-destination`, { headers })
    return res.data?.data?.path || '/portfolios'
  } catch {
    return '/portfolios'
  }
}

/**
 * After IAM issues a token, fetch user + tenant from RepayIntel API.
 * IAM's TokenPair only contains accessToken — no user/tenant objects.
 */
async function fetchUserAndTenant(accessToken: string): Promise<{ user: User; tenant: TenantInfo }> {
  const headers = { Authorization: `Bearer ${accessToken}` }
  const [userRes, tenantRes] = await Promise.all([
    axios.get(`${API_URL}/api/v1/users/me`, { headers }),
    axios.get(`${API_URL}/api/v1/tenants/me`, { headers }),
  ])
  return { user: userRes.data.data, tenant: tenantRes.data.data }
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
    mutationFn: async ({ email, code, tenantId }: { email: string; code: string; tenantId?: string }) => {
      const tokenResponse = await authApi.verifyOtp(email, code, tenantId)
      const { accessToken } = tokenResponse.data
      const { user, tenant } = await fetchUserAndTenant(accessToken)
      return { accessToken, user, tenant }
    },
    onSuccess: async ({ accessToken, user, tenant }) => {
      setAuth(accessToken, user, tenant)
      // Fetch portfolios before navigating so dashboard has data
      await usePortfolioStore.getState().fetch()
      toast.success('Welcome back!')
      const destination = await getPostLoginPath(accessToken)
      navigate(destination)
    },
  })
}

export function useGoogleAuth() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)

  return useMutation({
    mutationFn: async (idToken: string) => {
      const tokenResponse = await authApi.googleAuth(idToken)
      const { accessToken } = tokenResponse.data.data
      const { user, tenant } = await fetchUserAndTenant(accessToken)
      return { accessToken, user, tenant }
    },
    onSuccess: async ({ accessToken, user, tenant }) => {
      setAuth(accessToken, user, tenant)
      await usePortfolioStore.getState().fetch()
      toast.success('Welcome!')
      const destination = await getPostLoginPath(accessToken)
      navigate(destination)
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Google sign-in failed'))
    },
  })
}

export function useSignup() {
  const navigate = useNavigate()

  return useMutation({
    mutationFn: (data: SignupFormData) => authApi.signup(data),
    onSuccess: () => {
      // Signup sends OTP — user must log in to get a token
      toast.success('Account created! Check your email for the verification code.')
      navigate('/')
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
