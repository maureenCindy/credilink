import { createBrowserRouter, Navigate } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import { ProtectedRoute } from './ProtectedRoute'
import { PermissionRoute } from './PermissionRoute'

// Lazy loaded pages
const LandingPage = lazy(() => import('@/pages/landing/LandingPage'))
const SignupPage = lazy(() => import('@/pages/auth/SignupPage'))
const InviteAcceptPage = lazy(() => import('@/pages/auth/InviteAcceptPage'))
import AppLayout from '@/components/layout/AppLayout'
const AdminDashboardPage = lazy(() => import('@/pages/dashboard/AdminDashboardPage'))
const DashboardRedirect = lazy(() => import('@/pages/dashboard/DashboardRedirect'))
const LenderListPage = lazy(() => import('@/pages/lenders/LenderListPage'))
const LenderOnboardingPage = lazy(() => import('@/pages/lenders/LenderOnboardingPage'))
const LenderDetailPage = lazy(() => import('@/pages/lenders/LenderDetailPage'))
const LoanListPage = lazy(() => import('@/pages/loans/LoanListPage'))
const CreateLoanPage = lazy(() => import('@/pages/loans/CreateLoanPage'))
const LoanDetailPage = lazy(() => import('@/pages/loans/LoanDetailPage'))
const StaffDashboardPage = lazy(() => import('@/pages/dashboard/StaffDashboardPage'))
const TaskListPage = lazy(() => import('@/pages/tasks/TaskListPage'))
const TaskDetailPage = lazy(() => import('@/pages/tasks/TaskDetailPage'))
const ProfilePage = lazy(() => import('@/pages/settings/ProfilePage'))
const SettingsPage = lazy(() => import('@/pages/settings/SettingsPage'))
const ExchangeRatesPage = lazy(() => import('@/pages/settings/ExchangeRatesPage'))
const AnalyticsPage = lazy(() => import('@/pages/analytics/AnalyticsPage'))
const ReportsPage = lazy(() => import('@/pages/reports/ReportsPage'))
const AuditLogPage = lazy(() => import('@/pages/audit/AuditLogPage'))
const LoanPreviewCalculatorPage = lazy(() => import('@/pages/loans/LoanPreviewCalculatorPage'))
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
  { path: '/signup', element: <SuspenseWrapper><SignupPage /></SuspenseWrapper> },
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
          { path: '/portfolios', element: <SuspenseWrapper><DashboardRedirect /></SuspenseWrapper> },
          { path: '/portfolios/:id/dashboard', element: <SuspenseWrapper><DashboardRedirect /></SuspenseWrapper> },
          { path: '/portfolios/:id/*', element: <Navigate to="/dashboard" replace /> },
          { path: '/dashboard', element: <SuspenseWrapper><DashboardRedirect /></SuspenseWrapper> },
          { path: '/dashboard/admin', element: <SuspenseWrapper><AdminDashboardPage /></SuspenseWrapper> },
          { path: '/dashboard/staff', element: <SuspenseWrapper><StaffDashboardPage /></SuspenseWrapper> },
          { path: '/lenders', element: <SuspenseWrapper><LenderListPage /></SuspenseWrapper> },
          { path: '/lenders/new', element: <SuspenseWrapper><LenderOnboardingPage /></SuspenseWrapper> },
          { path: '/lenders/:id', element: <SuspenseWrapper><LenderDetailPage /></SuspenseWrapper> },
          { path: '/loans', element: <SuspenseWrapper><LoanListPage /></SuspenseWrapper> },
          { path: '/loans/new', element: <SuspenseWrapper><CreateLoanPage /></SuspenseWrapper> },
          { path: '/loans/:id', element: <SuspenseWrapper><LoanDetailPage /></SuspenseWrapper> },
          { path: '/tasks', element: <SuspenseWrapper><TaskListPage /></SuspenseWrapper> },
          { path: '/tasks/:id', element: <SuspenseWrapper><TaskDetailPage /></SuspenseWrapper> },
          { path: '/profile', element: <SuspenseWrapper><ProfilePage /></SuspenseWrapper> },
          { path: '/settings', element: <SuspenseWrapper><SettingsPage /></SuspenseWrapper> },
          { path: '/exchange-rates', element: <SuspenseWrapper><ExchangeRatesPage /></SuspenseWrapper> },
          { path: '/analytics', element: <PermissionRoute entity="analytics"><SuspenseWrapper><AnalyticsPage /></SuspenseWrapper></PermissionRoute> },
          { path: '/reports', element: <SuspenseWrapper><ReportsPage /></SuspenseWrapper> },
          { path: '/notifications', element: <SuspenseWrapper><NotificationListPage /></SuspenseWrapper> },
          { path: '/audit-logs', element: <PermissionRoute entity="auditlogs"><SuspenseWrapper><AuditLogPage /></SuspenseWrapper></PermissionRoute> },
          { path: '/loan-preview', element: <SuspenseWrapper><LoanPreviewCalculatorPage /></SuspenseWrapper> },
        ],
      },
    ],
  },

  // Error routes
  { path: '/unauthorized', element: <SuspenseWrapper><UnauthorizedPage /></SuspenseWrapper> },
  { path: '*', element: <SuspenseWrapper><NotFoundPage /></SuspenseWrapper> },
])
