import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import apiClient from '@/api/client'
import { setActiveDateFormat } from '@/lib/date'

export interface Portfolio {
  id: string
  name: string
  description: string | null
  defaultCurrency: string
  timezone: string
  fiscalYearStartMonth: number
  dateFormat: string
  benchmarkRate?: string
  incomeAllocationRatio: string
  expenseAllocationRatio: string
  portfolioType: string | null
  status: string
  isSample: boolean
  memberCount: number
  brandColor: string | null
  logoUrl: string | null
  requiredApprovers: number
  enforceMakerChecker: boolean
  eligibleApproverRoles: string[]
}

interface PortfolioStore {
  portfolios: Portfolio[]
  activePortfolioId: string | null
  viewingAsRole: string | null
  isLoading: boolean
  hasFetched: boolean
  onboardingComplete: boolean
  setActive: (id: string | null) => void
  setViewingAsRole: (role: string | null) => void
  setOnboardingComplete: (v: boolean) => void
  fetch: () => Promise<void>
  clear: () => void
}

export const usePortfolioStore = create<PortfolioStore>()(
  persist(
    (set) => ({
      portfolios: [],
      activePortfolioId: null,
      viewingAsRole: null,
      isLoading: false,
      hasFetched: false,
      onboardingComplete: false,

      setActive: (id) => set({ activePortfolioId: id }),
      setViewingAsRole: (role) => set({ viewingAsRole: role }),
      setOnboardingComplete: (v) => set({ onboardingComplete: v }),

      fetch: async () => {
        set({ isLoading: true })
        try {
          const { data } = await apiClient.get('/portfolios')
          const portfolios = data.data || []
          set({
            portfolios,
            isLoading: false,
            hasFetched: true,
            // Auto-select first portfolio if none selected
            activePortfolioId: portfolios.length === 1 ? portfolios[0].id : null,
          })
        } catch {
          set({ isLoading: false, hasFetched: true })
        }
      },

      clear: () => set({ portfolios: [], activePortfolioId: null, viewingAsRole: null, isLoading: false, hasFetched: false, onboardingComplete: false }),
    }),
    {
      name: 'repayintel-portfolio',
      partialize: (state) => ({ activePortfolioId: state.activePortfolioId }),
    }
  )
)

// Keep the `formatDate` helper in sync with the active portfolio's preferred date format,
// so every bare `formatDate(...)` call respects the user's setting without each caller having to pass it.
usePortfolioStore.subscribe((state) => {
  const active = state.portfolios.find((p) => p.id === state.activePortfolioId)
  setActiveDateFormat(active?.dateFormat)
})

export const useActivePortfolio = () =>
  usePortfolioStore((s) => s.portfolios.find((p) => p.id === s.activePortfolioId) ?? null)
export const usePortfolioCurrency = () =>
  usePortfolioStore((s) => {
    const p = s.portfolios.find((p) => p.id === s.activePortfolioId)
    return p?.defaultCurrency || 'USD'
  })
export const usePortfolioTimezone = () =>
  usePortfolioStore((s) => {
    const p = s.portfolios.find((p) => p.id === s.activePortfolioId)
    return p?.timezone || 'UTC'
  })
export const usePortfolioFiscalYearStart = () =>
  usePortfolioStore((s) => {
    const p = s.portfolios.find((p) => p.id === s.activePortfolioId)
    return p?.fiscalYearStartMonth ?? 1
  })
export const usePortfolioDateFormat = () =>
  usePortfolioStore((s) => {
    const p = s.portfolios.find((p) => p.id === s.activePortfolioId)
    return p?.dateFormat || 'DD/MM/YYYY'
  })
export const usePortfolios = () => usePortfolioStore((s) => s.portfolios)
export const useActivePortfolioId = () => usePortfolioStore((s) => s.activePortfolioId)
export const useViewingAsRole = () => usePortfolioStore((s) => s.viewingAsRole)
