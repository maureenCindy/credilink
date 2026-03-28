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
  isLoading: boolean
  setActive: (id: string | null) => void
  fetch: () => Promise<void>
  clear: () => void
}

export const usePortfolioStore = create<PortfolioStore>()(
  persist(
    (set) => ({
      portfolios: [],
      activePortfolioId: null,
      isLoading: false,

      setActive: (id) => set({ activePortfolioId: id }),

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

      clear: () => set({ portfolios: [], activePortfolioId: null, isLoading: false }),
    }),
    {
      name: 'repayintel-portfolio',
      partialize: (state) => ({ activePortfolioId: state.activePortfolioId }),
    }
  )
)

export const useActivePortfolio = () =>
  usePortfolioStore((s) => s.portfolios.find((p) => p.id === s.activePortfolioId) ?? null)
export const usePortfolios = () => usePortfolioStore((s) => s.portfolios)
export const useActivePortfolioId = () => usePortfolioStore((s) => s.activePortfolioId)
