import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import type { User, TenantInfo, AuthState } from '@/types/auth.types'

interface AuthStore extends AuthState {
  setAuth: (accessToken: string, refreshToken: string, user: User, tenant: TenantInfo) => void
  setTokens: (accessToken: string, refreshToken: string) => void
  logout: () => void
}

export const useAuthStore = create<AuthStore>()(
  subscribeWithSelector((set) => ({
    accessToken: null,
    refreshToken: null,
    user: null,
    tenant: null,
    isAuthenticated: false,

    setAuth: (accessToken, refreshToken, user, tenant) =>
      set({
        accessToken,
        refreshToken,
        user,
        tenant,
        isAuthenticated: true,
      }),

    setTokens: (accessToken, refreshToken) =>
      set({ accessToken, refreshToken }),

    logout: () =>
      set({
        accessToken: null,
        refreshToken: null,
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
