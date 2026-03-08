import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import type { PlanUsage } from '@/types/tenant.types'

interface TenantStore {
  usage: PlanUsage | null
  setUsage: (usage: PlanUsage) => void
  canCreateInvestor: () => boolean
  canCreateLoan: () => boolean
  canInviteUser: () => boolean
  clear: () => void
}

export const useTenantStore = create<TenantStore>()(
  subscribeWithSelector((set, get) => ({
    usage: null,

    setUsage: (usage) => set({ usage }),

    canCreateInvestor: () => {
      const usage = get().usage
      if (!usage) return false
      return usage.currentInvestors < usage.maxInvestors
    },

    canCreateLoan: () => {
      const usage = get().usage
      if (!usage) return false
      return usage.currentLoans < usage.maxLoans
    },

    canInviteUser: () => {
      const usage = get().usage
      if (!usage) return false
      return usage.currentUsers < usage.maxUsers
    },

    clear: () => set({ usage: null }),
  }))
)
