import { useMemo } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { PortfolioSwitcher } from '@/components/portfolio/PortfolioSwitcher'
import { RoleSwitcher } from '@/components/portfolio/RoleSwitcher'
import { useAuthStore } from '@/stores/auth.store'
import { useUiStore } from '@/stores/ui.store'
import { useLogout } from '@/hooks/useAuth'
import { usePermissions } from '@/providers/PermissionProvider'
import { usePortfolios, usePortfolioStore } from '@/stores/portfolio.store'
import { NAV_ITEMS } from '@/lib/constants'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard, Users, Landmark, CreditCard, CheckSquare,
  BarChart3, ScrollText, Settings, ChevronLeft, ChevronRight,
  LogOut, UsersRound, Calculator, Zap, TrendingUp, SlidersHorizontal,
  Rocket, ArrowRightLeft,
} from 'lucide-react'

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard, Users, Landmark, CreditCard, CheckSquare,
  BarChart3, ScrollText, Settings, UsersRound, Calculator, TrendingUp, SlidersHorizontal,
  ArrowRightLeft,
}

export function Sidebar() {
  const location = useLocation()
  const logout = useLogout()
  const userRole = useAuthStore((s) => s.user?.role)
  const user = useAuthStore((s) => s.user)
  const planTier = useAuthStore((s) => s.tenant?.subscriptionTier)
  const collapsed = useUiStore((s) => s.sidebarCollapsed)
  const toggleSidebar = useUiStore((s) => s.toggleSidebar)
  const { canAccess, isOwner, isLoaded } = usePermissions()
  const portfolios = usePortfolios()
  const portfolioLoading = usePortfolioStore((s) => s.isLoading)
  const onboardingComplete = usePortfolioStore((s) => s.onboardingComplete)
  if (portfolios.length > 0 && !onboardingComplete) {
    usePortfolioStore.getState().setOnboardingComplete(true)
  }
  const isOnboarding = !portfolioLoading && portfolios.length === 0

  const visibleItems = useMemo(() => {
    if (isOnboarding) return [] // sidebar items replaced by onboarding nav
    return NAV_ITEMS.filter((item) => {
      if (!isLoaded) return true
      if (item.entity && !canAccess(item.entity)) return false
      return true
    })
  }, [canAccess, isLoaded, isOnboarding])


  return (
    <aside
      className={cn(
        'fixed left-0 top-0 z-40 hidden h-screen flex-col border-r border-border bg-card transition-all duration-300 lg:flex',
        collapsed ? 'w-16' : 'w-64'
      )}
    >
      <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-4 overflow-visible relative z-10">
        {!collapsed && (
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground dark:bg-[#EEEEF5] dark:text-primary">
              <svg width="18" height="18" viewBox="4 1 23 30" fill="none">
                <line x1="6" y1="3" x2="6" y2="29" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round"/>
                <path d="M 6 3 C 6 3 25 3 25 13 C 25 22 6 22 6 22" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
                <line x1="6" y1="22" x2="24" y2="29" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round"/>
                <polygon fill="currentColor" points="24,29 18.53,29.24 22.13,28.27 20.13,25.14"/>
              </svg>
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-sidebar-foreground">Repay<span className="text-primary" style={{ fontStyle: 'italic' }}>Intel</span></h2>
            </div>
          </div>
        )}
        <button
          onClick={toggleSidebar}
          className="rounded-md p-1.5 text-muted-foreground hover:bg-sidebar-accent"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      {/* Portfolio switcher + Role switcher — hidden during onboarding */}
      {!collapsed && !isOnboarding && (
        <div className="border-b border-border px-2 py-2 space-y-1">
          <PortfolioSwitcher />
          <RoleSwitcher />
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-2 py-4">
        {isOnboarding ? (
          <div className="space-y-1">
            <Link
              to="/dashboard"
              className={cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                'bg-sidebar-accent text-sidebar-accent-foreground',
                collapsed && 'justify-center px-2'
              )}
            >
              <Rocket className="h-5 w-5 shrink-0" />
              {!collapsed && <span>Getting Started</span>}
            </Link>
          </div>
        ) : (() => {
          const ungrouped = visibleItems.filter((item) => !item.group)
          const groups = visibleItems.reduce<Record<string, typeof visibleItems>>((acc, item) => {
            if (item.group) {
              ;(acc[item.group] ??= []).push(item)
            }
            return acc
          }, {})

          return (
            <>
              <div className="space-y-1">
                {ungrouped.map((item) => {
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
                          : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                        collapsed && 'justify-center px-2'
                      )}
                    >
                      {Icon && <Icon className="h-5 w-5 shrink-0" />}
                      {!collapsed && <span>{item.label}</span>}
                    </Link>
                  )
                })}
              </div>

              {Object.entries(groups).map(([groupName, items]) => (
                <div key={groupName} className="mt-4">
                  <hr className="mb-3 border-sidebar-border" />
                  {!collapsed && (
                    <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/60">
                      {groupName}
                    </p>
                  )}
                  <div className="space-y-1">
                    {items.map((item) => {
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
                              : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                            collapsed && 'justify-center px-2'
                          )}
                        >
                          {Icon && <Icon className="h-5 w-5 shrink-0" />}
                          {!collapsed && <span>{item.label}</span>}
                        </Link>
                      )
                    })}
                  </div>
                </div>
              ))}
            </>
          )
        })()}
      </nav>


      {/* Bottom section: avatar, settings, logout */}
      <div className="border-t border-sidebar-border px-2 py-3 space-y-1">
        <Link
          to="/settings"
          className={cn(
            'flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
            location.pathname === '/settings'
              ? 'bg-sidebar-accent text-sidebar-accent-foreground'
              : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
            collapsed && 'justify-center px-2'
          )}
        >
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
            {user?.firstName?.[0]}{user?.lastName?.[0]}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1 text-left">
              <p className="truncate text-sm font-medium">{user?.firstName} {user?.lastName}</p>
              {planTier && userRole !== 'STAFF' && (
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-xs text-muted-foreground">{planTier.charAt(0) + planTier.slice(1).toLowerCase()} Plan</span>
                  {isOwner && planTier !== 'MAX' && (
                    <Link
                      to="/settings?tab=Billing"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary hover:bg-primary/20 transition-colors"
                    >
                      <Zap className="h-2.5 w-2.5" /> Upgrade
                    </Link>
                  )}
                </div>
              )}
            </div>
          )}
        </Link>


        <button
          onClick={logout}
          className={cn(
            'flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
            collapsed && 'justify-center px-2'
          )}
        >
          <LogOut className="h-5 w-5 shrink-0" />
          {!collapsed && <span>Log out</span>}
        </button>
      </div>
    </aside>
  )
}
