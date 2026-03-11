import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import type { User, TenantInfo, AuthState } from '@/types/auth.types'

interface AuthStore extends AuthState {
  setAuth: (accessToken: string, user: User, tenant: TenantInfo) => void
  setAccessToken: (accessToken: string) => void
  logout: () => void
}

export const useAuthStore = create<AuthStore>()(
  subscribeWithSelector((set) => ({
    accessToken: null,
    user: null,
    tenant: null,
    isAuthenticated: false,

    setAuth: (accessToken, user, tenant) =>
      set({
        accessToken,
        user,
        tenant,
        isAuthenticated: true,
      }),

    setAccessToken: (accessToken) =>
      set({ accessToken }),

    logout: () =>
      set({
        accessToken: null,
        user: null,
        tenant: null,
        isAuthenticated: false,
      }),
  }))
)

// Individual selectors
export const useUser = () => useAuthStore((s) => s.user)
export const useIsAuthenticated = () => useAuthStore((s) => s.isAuthenticated)
export const useTenantInfo = () => useAuthStore((s) => s.tenant)
export const useUserRole = () => useAuthStore((s) => s.user?.role)
