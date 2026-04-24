import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import type { PlanUsage } from '@/types/tenant.types'

interface TenantStore {
  usage: PlanUsage | null
  setUsage: (usage: PlanUsage) => void
  canCreatePortfolio: () => boolean
  canCreateLender: () => boolean
  canCreateLoan: () => boolean
  canInviteUser: () => boolean
  clear: () => void
}

export const useTenantStore = create<TenantStore>()(
  subscribeWithSelector((set, get) => ({
    usage: null,

    setUsage: (usage) => set({ usage }),

    canCreatePortfolio: () => {
      const usage = get().usage
      if (!usage) return true
      if (usage.maxPortfolios < 0) return true
      return usage.currentPortfolios < usage.maxPortfolios
    },

    canCreateLender: () => {
      const usage = get().usage
      if (!usage) return true // allow until usage loads
      if (usage.maxLenders < 0) return true
      return usage.currentLenders < usage.maxLenders
    },

    canCreateLoan: () => {
      const usage = get().usage
      if (!usage) return true // allow until usage loads
      if (usage.maxLoans < 0) return true
      return usage.currentLoans < usage.maxLoans
    },

    canInviteUser: () => {
      const usage = get().usage
      if (!usage) return true // allow until usage loads
      if (usage.maxUsers < 0) return true
      return usage.currentUsers < usage.maxUsers
    },

    clear: () => set({ usage: null }),
  }))
)
