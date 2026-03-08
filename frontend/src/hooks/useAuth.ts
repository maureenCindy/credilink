import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { authApi } from '@/api/auth.api'
import { useAuthStore } from '@/stores/auth.store'
import { useTenantStore } from '@/stores/tenant.store'
import { useNotificationStore } from '@/stores/notification.store'
import type { LoginFormData, SignupFormData } from '@/schemas/auth.schema'

export function useLogin() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)

  return useMutation({
    mutationFn: (data: LoginFormData) => authApi.login(data),
    onSuccess: (response) => {
      const { accessToken, refreshToken, user, tenant } = response.data.data
      setAuth(accessToken, refreshToken, user, tenant)
      toast.success('Welcome back!')
      navigate('/dashboard')
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Login failed. Please check your credentials.'
      toast.error(message)
    },
  })
}

export function useSignup() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)

  return useMutation({
    mutationFn: (data: Omit<SignupFormData, 'confirmPassword'>) =>
      authApi.signup(data),
    onSuccess: (response) => {
      const { accessToken, refreshToken, user, tenant } = response.data.data
      setAuth(accessToken, refreshToken, user, tenant)
      navigate('/dashboard')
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
    navigate('/login')
  }
}
