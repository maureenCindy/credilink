import { createBrowserRouter, Navigate } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import { ProtectedRoute } from './ProtectedRoute'

// Lazy loaded pages
const LandingPage = lazy(() => import('@/pages/landing/LandingPage'))
// SignupPage removed — OTP flow handles both login and signup
const InviteAcceptPage = lazy(() => import('@/pages/auth/InviteAcceptPage'))
import AppLayout from '@/components/layout/AppLayout'
const BorrowerDashboardPage = lazy(() => import('@/pages/dashboard/BorrowerDashboard'))
const CreatePortfolioPage = lazy(() => import('@/pages/onboarding/GettingStartedPage'))
const LenderListPage = lazy(() => import('@/pages/lenders/LenderListPage'))
const LenderOnboardingPage = lazy(() => import('@/pages/lenders/LenderOnboardingPage'))
const LenderDetailPage = lazy(() => import('@/pages/lenders/LenderDetailPage'))
const LoanListPage = lazy(() => import('@/pages/loans/LoanListPage'))
const CreateLoanPage = lazy(() => import('@/pages/loans/CreateLoanPage'))
const LoanDetailPage = lazy(() => import('@/pages/loans/LoanDetailPage'))
// StaffDashboardPage removed — single dashboard per portfolio
const TaskListPage = lazy(() => import('@/pages/tasks/TaskListPage'))
const TaskDetailPage = lazy(() => import('@/pages/tasks/TaskDetailPage'))
const PaymentListPage = lazy(() => import('@/pages/payments/PaymentListPage'))
const SettingsPage = lazy(() => import('@/pages/settings/SettingsPage'))
const ExchangeRatesPage = lazy(() => import('@/pages/settings/ExchangeRatesPage'))
const AnalyticsPage = lazy(() => import('@/pages/analytics/AnalyticsPage'))
const ReportsPage = lazy(() => import('@/pages/reports/ReportsPage'))
const AuditLogPage = lazy(() => import('@/pages/audit/AuditLogPage'))
const LoanPreviewCalculatorPage = lazy(() => import('@/pages/loans/LoanPreviewCalculatorPage'))
const PortfolioSettingsPage = lazy(() => import('@/pages/portfolio-settings/PortfolioSettingsPage'))
const NotificationListPage = lazy(() => import('@/pages/notifications/NotificationListPage'))
const TermsPage = lazy(() => import('@/pages/legal/TermsPage'))
const PrivacyPolicyPage = lazy(() => import('@/pages/legal/PrivacyPolicyPage'))
const NotFoundPage = lazy(() => import('@/pages/errors/NotFoundPage'))
const UnauthorizedPage = lazy(() => import('@/pages/errors/UnauthorizedPage'))

function SuspenseWrapper({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      }
    >
      {children}
    </Suspense>
  )
}

export const router = createBrowserRouter([
  // Public routes
  { path: '/', element: <SuspenseWrapper><LandingPage /></SuspenseWrapper> },
  { path: '/login', element: <SuspenseWrapper><LandingPage /></SuspenseWrapper> },
  { path: '/signup', element: <Navigate to="/" replace /> },
  { path: '/invite/:token', element: <SuspenseWrapper><InviteAcceptPage /></SuspenseWrapper> },
  { path: '/terms', element: <SuspenseWrapper><TermsPage /></SuspenseWrapper> },
  { path: '/privacy-policy', element: <SuspenseWrapper><PrivacyPolicyPage /></SuspenseWrapper> },

  // Authenticated routes — existing paths (will progressively move to /portfolios/:id/*)
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: '/app', element: <Navigate to="/dashboard" replace /> },
          { path: '/portfolios', element: <SuspenseWrapper><BorrowerDashboardPage /></SuspenseWrapper> },
          { path: '/portfolios/create', element: <SuspenseWrapper><CreatePortfolioPage /></SuspenseWrapper> },
          { path: '/portfolios/:id/dashboard', element: <SuspenseWrapper><BorrowerDashboardPage /></SuspenseWrapper> },
          { path: '/portfolios/:id/*', element: <Navigate to="/dashboard" replace /> },
          { path: '/dashboard', element: <SuspenseWrapper><BorrowerDashboardPage /></SuspenseWrapper> },
          { path: '/dashboard/admin', element: <Navigate to="/dashboard" replace /> },
          { path: '/dashboard/staff', element: <Navigate to="/dashboard" replace /> },
          { path: '/lenders', element: <SuspenseWrapper><LenderListPage /></SuspenseWrapper> },
          { path: '/lenders/new', element: <SuspenseWrapper><LenderOnboardingPage /></SuspenseWrapper> },
          { path: '/lenders/:id', element: <SuspenseWrapper><LenderDetailPage /></SuspenseWrapper> },
          { path: '/loans', element: <SuspenseWrapper><LoanListPage /></SuspenseWrapper> },
          { path: '/loans/new', element: <SuspenseWrapper><CreateLoanPage /></SuspenseWrapper> },
          { path: '/loans/:id', element: <SuspenseWrapper><LoanDetailPage /></SuspenseWrapper> },
          { path: '/tasks', element: <SuspenseWrapper><TaskListPage /></SuspenseWrapper> },
          { path: '/tasks/:id', element: <SuspenseWrapper><TaskDetailPage /></SuspenseWrapper> },
          { path: '/payments', element: <SuspenseWrapper><PaymentListPage /></SuspenseWrapper> },
          { path: '/profile', element: <Navigate to="/settings" replace /> },
          { path: '/settings', element: <SuspenseWrapper><SettingsPage /></SuspenseWrapper> },
          { path: '/exchange-rates', element: <SuspenseWrapper><ExchangeRatesPage /></SuspenseWrapper> },
          { path: '/analytics', element: <SuspenseWrapper><AnalyticsPage /></SuspenseWrapper> },
          { path: '/reports', element: <SuspenseWrapper><ReportsPage /></SuspenseWrapper> },
          { path: '/notifications', element: <SuspenseWrapper><NotificationListPage /></SuspenseWrapper> },
          { path: '/audit-logs', element: <SuspenseWrapper><AuditLogPage /></SuspenseWrapper> },
          { path: '/loan-preview', element: <SuspenseWrapper><LoanPreviewCalculatorPage /></SuspenseWrapper> },
          { path: '/portfolio-settings', element: <SuspenseWrapper><PortfolioSettingsPage /></SuspenseWrapper> },
          { path: '/portfolio-settings/:section', element: <SuspenseWrapper><PortfolioSettingsPage /></SuspenseWrapper> },
        ],
      },
    ],
  },

  // Error routes
  { path: '/unauthorized', element: <SuspenseWrapper><UnauthorizedPage /></SuspenseWrapper> },
  { path: '*', element: <SuspenseWrapper><NotFoundPage /></SuspenseWrapper> },
])
