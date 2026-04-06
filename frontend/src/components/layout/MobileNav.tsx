import { useState, useEffect, useCallback } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Menu, X, LayoutDashboard, Users, Landmark, CreditCard, CheckSquare, BarChart3, ScrollText, Settings, LogOut } from 'lucide-react'
import { useAuthStore } from '@/stores/auth.store'
import { useLogout } from '@/hooks/useAuth'
import { usePermissions } from '@/providers/PermissionProvider'
import { usePortfolios, usePortfolioStore } from '@/stores/portfolio.store'
import { NAV_ITEMS } from '@/lib/constants'
import { cn } from '@/lib/utils'

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard, Users, Landmark, CreditCard, CheckSquare,
  BarChart3, ScrollText, Settings,
}

export function MobileNav() {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const logout = useLogout()
  const userRole = useAuthStore((s) => s.user?.role)
  const user = useAuthStore((s) => s.user)
  const tenantName = useAuthStore((s) => s.tenant?.name)
  const { isOwner, canAccess, isLoaded } = usePermissions()
  const portfolios = usePortfolios()
  const portfolioLoading = usePortfolioStore((s) => s.isLoading)
  const onboardingComplete = usePortfolioStore((s) => s.onboardingComplete)
  if (portfolios.length > 0 && !onboardingComplete) {
    usePortfolioStore.getState().setOnboardingComplete(true)
  }
  const isOnboarding = !portfolioLoading && portfolios.length === 0

  const visibleItems = isOnboarding
    ? [{ label: 'Getting Started', path: '/dashboard', icon: 'LayoutDashboard' }]
    : NAV_ITEMS.filter((item) => {
        if (!isLoaded) return true
        if (item.entity && !canAccess(item.entity)) return false
        return true
      })

  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  const handleClose = useCallback(() => setOpen(false), [])

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center justify-center rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-accent-foreground lg:hidden"
        aria-label="Open navigation menu"
      >
        <Menu className="h-6 w-6" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/50 lg:hidden"
          onClick={handleClose}
          aria-hidden="true"
        />
      )}

      <div
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-sidebar-background shadow-xl transition-transform duration-300 ease-in-out lg:hidden',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-4">
          <div className="flex items-center gap-2 truncate">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground dark:bg-[#EEEEF5] dark:text-primary">
              <svg width="18" height="18" viewBox="4 1 23 30" fill="none">
                <line x1="6" y1="3" x2="6" y2="29" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round"/>
                <path d="M 6 3 C 6 3 25 3 25 13 C 25 22 6 22 6 22" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
                <line x1="6" y1="22" x2="24" y2="29" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round"/>
                <polygon fill="currentColor" points="24,29 18.53,29.24 22.13,28.27 20.13,25.14"/>
              </svg>
            </div>
            <div className="truncate">
              <h2 className="text-sm font-bold text-sidebar-foreground">Repay<span className="text-primary" style={{ fontStyle: 'italic' }}>Intel</span></h2>
              <p className="truncate text-xs text-muted-foreground">{tenantName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-sidebar-accent"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-4">
          {visibleItems.map((item) => {
            const Icon = iconMap[item.icon]
            const isActive = location.pathname.startsWith(item.path)
            return (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                )}
              >
                {Icon && <Icon className="h-5 w-5 shrink-0" />}
                <span>{item.label}</span>
              </Link>
            )
          })}
        </nav>

        {/* Bottom section */}
        <div className="border-t border-sidebar-border px-2 py-3 space-y-1">
          {user && (
            <Link
              to="/profile"
              className={cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                location.pathname === '/profile'
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                  : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
              )}
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                {user.firstName?.[0]}{user.lastName?.[0]}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{user.firstName} {user.lastName}</p>
                <p className="truncate text-xs text-muted-foreground">{user.email}</p>
              </div>
            </Link>
          )}
          {isOwner && (
            <Link
              to="/settings"
              className={cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                location.pathname.startsWith('/settings')
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                  : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
              )}
            >
              <Settings className="h-5 w-5 shrink-0" />
              <span>Settings</span>
            </Link>
          )}
          <button
            onClick={logout}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          >
            <LogOut className="h-5 w-5 shrink-0" />
            <span>Log out</span>
          </button>
        </div>
      </div>
    </>
  )
}
