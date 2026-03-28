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

    setAuth: (accessToken, user, tenant) => {
      localStorage.setItem('repayintel_token', accessToken)
      set({ accessToken, user, tenant, isAuthenticated: true })
    },

    setAccessToken: (accessToken) => {
      localStorage.setItem('repayintel_token', accessToken)
      set({ accessToken })
    },

    logout: () => {
      localStorage.removeItem('repayintel_token')
      set({ accessToken: null, user: null, tenant: null, isAuthenticated: false, isBootstrapping: false })
    },

    bootstrap: async () => {
      if (get().isAuthenticated) {
        set({ isBootstrapping: false })
        return
      }

      // Try to restore from localStorage first (survives page refresh)
      const savedToken = localStorage.getItem('repayintel_token')
      if (!savedToken) {
        set({ isBootstrapping: false })
        return
      }

      try {
        const headers = { Authorization: `Bearer ${savedToken}` }
        const [profileRes, tenantRes] = await Promise.all([
          axios.get(`${import.meta.env.VITE_API_URL || ''}/api/v1/users/me`, { headers }),
          axios.get(`${import.meta.env.VITE_API_URL || ''}/api/v1/tenants/me`, { headers }),
        ])

        set({
          accessToken: savedToken,
          user: profileRes.data.data,
          tenant: tenantRes.data.data,
          isAuthenticated: true,
          isBootstrapping: false,
        })
      } catch {
        // Token expired or invalid — clear and show login
        localStorage.removeItem('repayintel_token')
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
