import { Link, useLocation, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/query-keys'
import { ChevronRight } from 'lucide-react'

const ROUTE_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  investors: 'Investors',
  loans: 'Loans',
  payments: 'Payments',
  tasks: 'Tasks',
  reports: 'Reports',
  'audit-logs': 'Audit Log',
  settings: 'Settings',
  new: 'New',
  'loan-officer': 'Loan Officer',
}

export function Breadcrumbs() {
  const location = useLocation()
  const params = useParams()
  const queryClient = useQueryClient()

  const segments = location.pathname.split('/').filter(Boolean)

  // Try to resolve a friendly label for detail pages from cached query data
  function resolveIdLabel(id: string, parentSegment: string): string | null {
    if (parentSegment === 'loans') {
      const cached = queryClient.getQueryData<{ data?: { loanCode?: string } }>(queryKeys.loans.detail(id))
      return cached?.data?.loanCode ?? null
    }
    if (parentSegment === 'investors') {
      const cached = queryClient.getQueryData<{ data?: { investorCode?: string } }>(queryKeys.investors.detail(id))
      return cached?.data?.investorCode ?? null
    }
    return null
  }

  // Build crumbs: always start with Dashboard
  const crumbs: { label: string; path: string; isLast: boolean }[] = []

  // If we're on /dashboard itself, just show "Dashboard" as current
  if (segments.length === 1 && segments[0] === 'dashboard') {
    crumbs.push({ label: 'Dashboard', path: '/dashboard', isLast: true })
  } else {
    // Dashboard is always the root link
    crumbs.push({ label: 'Dashboard', path: '/dashboard', isLast: false })

    segments.forEach((segment, index) => {
      // Skip "dashboard" since we already added it
      if (segment === 'dashboard') return

      const path = '/' + segments.slice(0, index + 1).join('/')
      const isLast = index === segments.length - 1
      const isId = params.id && segment === params.id

      let label = ROUTE_LABELS[segment]
      if (!label) {
        if (isId) {
          const parentSegment = segments[index - 1] ?? ''
          label = resolveIdLabel(segment, parentSegment) ?? segment.slice(0, 8) + '…'
        } else {
          label = segment.charAt(0).toUpperCase() + segment.slice(1).replace(/-/g, ' ')
        }
      }

      crumbs.push({ label, path, isLast })
    })
  }

  return (
    <nav className="flex items-center gap-1.5 text-sm">
      {crumbs.map((crumb, index) => (
        <span key={crumb.path} className="flex items-center gap-1.5">
          {index > 0 && <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50" />}
          {crumb.isLast ? (
            <span className="font-medium text-foreground">{crumb.label}</span>
          ) : (
            <Link
              to={crumb.path}
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              {crumb.label}
            </Link>
          )}
        </span>
      ))}
    </nav>
  )
}
