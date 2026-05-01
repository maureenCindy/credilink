import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronDown, Plus, FolderOpen, BarChart3, Settings } from 'lucide-react'
import { usePortfolioStore, useActivePortfolio, usePortfolios } from '@/stores/portfolio.store'
import { useTenantStore } from '@/stores/tenant.store'
import { queryClient } from '@/lib/query-client'

export function PortfolioSwitcher() {
  const [isOpen, setIsOpen] = useState(false)
  const [focusedIndex, setFocusedIndex] = useState<number>(-1)
  const navigate = useNavigate()
  const portfolios = usePortfolios()
  const active = useActivePortfolio()
  const setActive = usePortfolioStore((s) => s.setActive)
  const fetch = usePortfolioStore((s) => s.fetch)
  const canCreate = useTenantStore((s) => s.canCreatePortfolio)
  const usage = useTenantStore((s) => s.usage)

  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])
  const menuId = useId()

  useEffect(() => {
    fetch()
  }, [fetch])

  // Outside-click + Escape: close the dropdown when the user clicks elsewhere or presses Esc.
  // Without this the menu lingers after focus moves away — a common UX bug for hand-rolled
  // dropdowns. Escape also returns focus to the trigger so keyboard users don't lose place.
  useEffect(() => {
    if (!isOpen) return
    const handlePointer = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [isOpen])

  // When opening, focus the active portfolio (or "All Portfolios" if none active) so arrow
  // keys land somewhere meaningful instead of starting at the top every time.
  useEffect(() => {
    if (!isOpen) return
    const activeIdx = active ? portfolios.findIndex((p) => p.id === active.id) + 1 /* +1 for "All" row */ : 0
    setFocusedIndex(activeIdx)
    // Defer focus until after the menu paints — direct .focus() on a just-rendered element
    // sometimes loses on some browsers because layout isn't settled.
    requestAnimationFrame(() => {
      itemRefs.current[activeIdx]?.focus()
    })
  }, [isOpen, active, portfolios])

  const handleSelect = (portfolioId: string | null) => {
    setActive(portfolioId)
    setIsOpen(false)
    triggerRef.current?.focus()
    queryClient.invalidateQueries()
    if (portfolioId) {
      navigate(`/portfolios/${portfolioId}/dashboard`)
    } else {
      navigate('/portfolios')
    }
  }

  // Arrow-key navigation through menu items. Items list = ["All Portfolios", ...portfolios].
  // Create/Upgrade row at the end is skipped from arrow navigation since it's a different
  // action class — Tab still reaches it for keyboard users.
  const totalNavigableItems = 1 + portfolios.length // "All" + each portfolio
  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      const next = (focusedIndex + 1) % totalNavigableItems
      setFocusedIndex(next)
      itemRefs.current[next]?.focus()
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      const prev = focusedIndex <= 0 ? totalNavigableItems - 1 : focusedIndex - 1
      setFocusedIndex(prev)
      itemRefs.current[prev]?.focus()
    } else if (e.key === 'Home') {
      e.preventDefault()
      setFocusedIndex(0)
      itemRefs.current[0]?.focus()
    } else if (e.key === 'End') {
      e.preventDefault()
      const last = totalNavigableItems - 1
      setFocusedIndex(last)
      itemRefs.current[last]?.focus()
    }
  }

  // Settings gear is only meaningful when a portfolio is active — the settings page itself
  // depends on having one. When in the consolidated "All Portfolios" view, disable rather
  // than letting the user land on a broken settings screen.
  const settingsEnabled = active != null

  // No portfolios — hide entirely
  if (portfolios.length === 0) return null

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center">
        {/* Portfolio name + switch dropdown */}
        <button
          ref={triggerRef}
          onClick={() => setIsOpen(!isOpen)}
          className="flex flex-1 items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-accent min-w-0"
          aria-haspopup="menu"
          aria-expanded={isOpen}
          aria-controls={menuId}
          aria-label={active ? `Active portfolio: ${active.name}. Switch portfolio.` : 'Switch portfolio'}
        >
          <FolderOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0 text-left">
            <span className="block truncate">{active?.name ?? 'All Portfolios'}</span>
            <span className="block text-[10px] font-normal text-muted-foreground">{portfolios.length > 1 ? 'Switch portfolio' : 'Portfolio'}</span>
          </div>
          <ChevronDown className={`ml-auto h-4 w-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>

        {/* Settings gear — disabled when no portfolio is active because the settings page is
            portfolio-scoped and would land on a broken state. Tooltip tells the user why. */}
        <button
          onClick={() => settingsEnabled && navigate('/portfolio-settings')}
          disabled={!settingsEnabled}
          className="shrink-0 rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-muted-foreground"
          title={settingsEnabled ? 'Portfolio settings' : 'Pick a portfolio first to access its settings'}
          aria-label={settingsEnabled ? 'Open portfolio settings' : 'Portfolio settings (disabled — pick a portfolio first)'}
        >
          <Settings className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {isOpen && (
        <div
          id={menuId}
          role="menu"
          aria-label="Switch portfolio"
          onKeyDown={handleMenuKeyDown}
          className="absolute left-0 right-0 top-full z-50 mt-1 rounded-md border border-border bg-popover py-1 shadow-md"
        >
          {/* Consolidated view */}
          <button
            ref={(el) => { itemRefs.current[0] = el }}
            onClick={() => handleSelect(null)}
            role="menuitem"
            tabIndex={focusedIndex === 0 ? 0 : -1}
            className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-accent focus:bg-accent focus:outline-none"
          >
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
            <span>All Portfolios</span>
          </button>

          <div className="my-1 border-t border-border" role="separator" />

          {/* Portfolio list */}
          {portfolios.map((p, i) => {
            const idx = i + 1 // offset by the "All Portfolios" entry
            return (
              <button
                key={p.id}
                ref={(el) => { itemRefs.current[idx] = el }}
                onClick={() => handleSelect(p.id)}
                role="menuitem"
                tabIndex={focusedIndex === idx ? 0 : -1}
                aria-current={active?.id === p.id ? 'true' : undefined}
                className={`flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-accent focus:bg-accent focus:outline-none ${
                  active?.id === p.id ? 'bg-accent font-medium' : ''
                }`}
              >
                <FolderOpen className="h-4 w-4" aria-hidden="true" />
                <span className="truncate">{p.name}</span>
                {active?.id === p.id && <span className="sr-only">(currently selected)</span>}
              </button>
            )
          })}

          <div className="my-1 border-t border-border" role="separator" />

          {/* Actions — separate from arrow-key navigation; reachable via Tab */}
          {canCreate() ? (
            <button
              onClick={() => { setIsOpen(false); navigate('/portfolios/create') }}
              role="menuitem"
              className="flex w-full items-center gap-2 px-3 py-2 text-sm text-primary hover:bg-accent focus:bg-accent focus:outline-none"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create Portfolio</span>
            </button>
          ) : (
            <div className="px-3 py-2 text-xs text-muted-foreground">
              Portfolio limit reached ({usage?.maxPortfolios}). <button onClick={() => { setIsOpen(false); navigate('/settings') }} className="text-primary hover:underline">Upgrade plan</button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
