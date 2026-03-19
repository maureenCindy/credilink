import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import axios from 'axios'
import type { User, TenantInfo, AuthState } from '@/types/auth.types'

interface AuthStore extends AuthState {
  /** True while the app is attempting to restore the session on first load */
  isBootstrapping: boolean
  setAuth: (accessToken: string, user: User, tenant: TenantInfo) => void
  setAccessToken: (accessToken: string) => void
  logout: () => void
  /** Attempt to restore session from refresh-token cookie on app boot */
  bootstrap: () => Promise<void>
}

export const useAuthStore = create<AuthStore>()(
  subscribeWithSelector((set, get) => ({
    accessToken: null,
    user: null,
    tenant: null,
    isAuthenticated: false,
    isBootstrapping: true,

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
        isBootstrapping: false,
      }),

    bootstrap: async () => {
      // Already authenticated (e.g. login just happened)
      if (get().isAuthenticated) {
        set({ isBootstrapping: false })
        return
      }
      try {
        const response = await axios.post(`${import.meta.env.VITE_API_URL || ''}/api/v1/auth/refresh`, {}, { withCredentials: true })
        const { accessToken, user, tenant } = response.data.data
        set({ accessToken, user, tenant, isAuthenticated: true, isBootstrapping: false })
      } catch {
        set({ isBootstrapping: false })
      }
    },
  }))
)

// Individual selectors
export const useUser = () => useAuthStore((s) => s.user)
export const useIsAuthenticated = () => useAuthStore((s) => s.isAuthenticated)
export const useTenantInfo = () => useAuthStore((s) => s.tenant)
export const useUserRole = () => useAuthStore((s) => s.user?.role)
