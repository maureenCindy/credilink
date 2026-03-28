import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronDown, Plus, FolderOpen, BarChart3, Settings } from 'lucide-react'
import { usePortfolioStore, useActivePortfolio, usePortfolios } from '@/stores/portfolio.store'
import { PortfolioSettingsDrawer } from './PortfolioSettingsDrawer'
import { queryClient } from '@/lib/query-client'

export function PortfolioSwitcher() {
  const [isOpen, setIsOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const navigate = useNavigate()
  const portfolios = usePortfolios()
  const active = useActivePortfolio()
  const setActive = usePortfolioStore((s) => s.setActive)
  const fetch = usePortfolioStore((s) => s.fetch)

  useEffect(() => {
    fetch()
  }, [fetch])

  const handleSelect = (portfolioId: string | null) => {
    setActive(portfolioId)
    setIsOpen(false)
    queryClient.invalidateQueries()
    if (portfolioId) {
      navigate(`/portfolios/${portfolioId}/dashboard`)
    } else {
      navigate('/portfolios')
    }
  }

  // Hide switcher for single portfolio (Starter tier)
  if (portfolios.length <= 1 && !active?.isSample) {
    return null
  }

  return (
    <>
      <div className="relative">
        <div className="flex items-center">
          {/* Portfolio name + switch dropdown */}
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="flex flex-1 items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-accent min-w-0"
          >
            <FolderOpen className="h-4 w-4 shrink-0" />
            <div className="min-w-0 text-left">
              <span className="block truncate">{active?.name ?? 'All Portfolios'}</span>
              <span className="block text-[10px] font-normal text-muted-foreground">Switch portfolio</span>
            </div>
            <ChevronDown className={`ml-auto h-4 w-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* Settings gear */}
          <button
            onClick={() => setSettingsOpen(true)}
            className="shrink-0 rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
            title="Portfolio settings"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>

        {isOpen && (
          <div className="absolute left-0 right-0 top-full z-50 mt-1 rounded-md border border-border bg-popover py-1 shadow-md">
            {/* Consolidated view */}
            <button
              onClick={() => handleSelect(null)}
              className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-accent"
            >
              <BarChart3 className="h-4 w-4" />
              <span>All Portfolios</span>
            </button>

            <div className="my-1 border-t border-border" />

            {/* Portfolio list */}
            {portfolios.map((p) => (
              <button
                key={p.id}
                onClick={() => handleSelect(p.id)}
                className={`flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-accent ${
                  active?.id === p.id ? 'bg-accent font-medium' : ''
                }`}
              >
                <FolderOpen className="h-4 w-4" />
                <span className="truncate">{p.name}</span>
                {p.isSample && (
                  <span className="ml-auto text-xs text-muted-foreground">Sample</span>
                )}
              </button>
            ))}

            <div className="my-1 border-t border-border" />

            {/* Actions */}
            <button
              onClick={() => { setIsOpen(false); navigate('/portfolios/create') }}
              className="flex w-full items-center gap-2 px-3 py-2 text-sm text-primary hover:bg-accent"
            >
              <Plus className="h-4 w-4" />
              <span>Create Portfolio</span>
            </button>
          </div>
        )}
      </div>

      {/* Settings Drawer */}
      <PortfolioSettingsDrawer isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  )
}
