import { useEffect } from 'react'
import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Header } from './Header'
import { RoleSimulationBanner } from './RoleSimulationBanner'
import { useUiStore } from '@/stores/ui.store'
import { usePortfolioStore } from '@/stores/portfolio.store'
import { useWebSocket } from '@/hooks/useWebSocket'
import { PermissionProvider } from '@/providers/PermissionProvider'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { cn } from '@/lib/utils'

export default function AppLayout() {
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed)
  useWebSocket()

  // Fetch portfolios on app mount — ensures data is available for sidebar/dashboard
  const fetchPortfolios = usePortfolioStore((s) => s.fetch)
  useEffect(() => { fetchPortfolios() }, [fetchPortfolios])

  return (
    <PermissionProvider>
      <div className="flex h-screen overflow-hidden bg-background">
        <Sidebar />
        <div
          className={cn(
            'flex flex-1 flex-col overflow-hidden transition-all duration-300',
            sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-64'
          )}
        >
          <RoleSimulationBanner />
          <Header />
          <main className="flex-1 overflow-y-auto bg-background p-4 lg:p-6">
            <ErrorBoundary>
              <Outlet />
            </ErrorBoundary>
          </main>
        </div>
      </div>
    </PermissionProvider>
  )
}
