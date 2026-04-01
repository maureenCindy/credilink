import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import apiClient from '@/api/client'

export interface Portfolio {
  id: string
  name: string
  description: string | null
  defaultCurrency: string
  portfolioType: string | null
  status: string
  isSample: boolean
  memberCount: number
}

interface PortfolioStore {
  portfolios: Portfolio[]
  activePortfolioId: string | null
  viewingAsRole: string | null
  isLoading: boolean
  onboardingComplete: boolean
  onboardingStep: number
  setActive: (id: string | null) => void
  setViewingAsRole: (role: string | null) => void
  setOnboardingComplete: (v: boolean) => void
  setOnboardingStep: (step: number) => void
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
      onboardingComplete: false,
      onboardingStep: 0,

      setActive: (id) => set({ activePortfolioId: id }),
      setViewingAsRole: (role) => set({ viewingAsRole: role }),
      setOnboardingComplete: (v) => set({ onboardingComplete: v }),
      setOnboardingStep: (step) => set({ onboardingStep: step }),

      fetch: async () => {
        set({ isLoading: true })
        try {
          const { data } = await apiClient.get('/portfolios')
          const portfolios = data.data || []
          set({
            portfolios,
            isLoading: false,
            // Auto-select first portfolio if none selected
            activePortfolioId: portfolios.length === 1 ? portfolios[0].id : null,
          })
        } catch {
          set({ isLoading: false })
        }
      },

      clear: () => set({ portfolios: [], activePortfolioId: null, viewingAsRole: null, isLoading: false, onboardingComplete: false, onboardingStep: 0 }),
    }),
    {
      name: 'repayintel-portfolio',
      partialize: (state) => ({ activePortfolioId: state.activePortfolioId, onboardingComplete: state.onboardingComplete, onboardingStep: state.onboardingStep }),
    }
  )
)

export const useActivePortfolio = () =>
  usePortfolioStore((s) => s.portfolios.find((p) => p.id === s.activePortfolioId) ?? null)
export const usePortfolios = () => usePortfolioStore((s) => s.portfolios)
export const useActivePortfolioId = () => usePortfolioStore((s) => s.activePortfolioId)
export const useViewingAsRole = () => usePortfolioStore((s) => s.viewingAsRole)
