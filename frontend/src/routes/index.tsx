import { createBrowserRouter, Navigate } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import { ProtectedRoute } from './ProtectedRoute'
import { OwnerRoute } from './OwnerRoute'
import { PermissionRoute } from './PermissionRoute'

// Lazy loaded pages
const LandingPage = lazy(() => import('@/pages/landing/LandingPage'))
const SignupPage = lazy(() => import('@/pages/auth/SignupPage'))
const InviteAcceptPage = lazy(() => import('@/pages/auth/InviteAcceptPage'))
import AppLayout from '@/components/layout/AppLayout'
const AdminDashboardPage = lazy(() => import('@/pages/dashboard/AdminDashboardPage'))
const DashboardRedirect = lazy(() => import('@/pages/dashboard/DashboardRedirect'))
const InvestorListPage = lazy(() => import('@/pages/investors/InvestorListPage'))
const InvestorOnboardingPage = lazy(() => import('@/pages/investors/InvestorOnboardingPage'))
const InvestorDetailPage = lazy(() => import('@/pages/investors/InvestorDetailPage'))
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
const OnboardingPage = lazy(() => import('@/pages/onboarding/OnboardingPage'))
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
  {
    path: '/',
    element: <SuspenseWrapper><LandingPage /></SuspenseWrapper>,
  },
  {
    path: '/login',
    element: <SuspenseWrapper><LandingPage /></SuspenseWrapper>,
  },
  {
    path: '/signup',
    element: <SuspenseWrapper><SignupPage /></SuspenseWrapper>,
  },
  {
    path: '/invite/:token',
    element: <SuspenseWrapper><InviteAcceptPage /></SuspenseWrapper>,
  },
  {
    path: '/terms',
    element: <SuspenseWrapper><TermsPage /></SuspenseWrapper>,
  },
  {
    path: '/privacy-policy',
    element: <SuspenseWrapper><PrivacyPolicyPage /></SuspenseWrapper>,
  },
  {
    path: '/onboarding',
    element: <ProtectedRoute />,
    children: [
      {
        index: true,
        element: <SuspenseWrapper><OnboardingPage /></SuspenseWrapper>,
      },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          {
            path: '/app',
            element: <Navigate to="/dashboard" replace />,
          },
          {
            path: '/dashboard',
            element: <SuspenseWrapper><DashboardRedirect /></SuspenseWrapper>,
          },
          {
            path: '/dashboard/admin',
            element: <OwnerRoute><SuspenseWrapper><AdminDashboardPage /></SuspenseWrapper></OwnerRoute>,
          },
          {
            path: '/investors',
            element: <SuspenseWrapper><InvestorListPage /></SuspenseWrapper>,
          },
          {
            path: '/investors/new',
            element: <SuspenseWrapper><InvestorOnboardingPage /></SuspenseWrapper>,
          },
          {
            path: '/investors/:id',
            element: <SuspenseWrapper><InvestorDetailPage /></SuspenseWrapper>,
          },
          {
            path: '/loans',
            element: <SuspenseWrapper><LoanListPage /></SuspenseWrapper>,
          },
          {
            path: '/loans/new',
            element: <SuspenseWrapper><CreateLoanPage /></SuspenseWrapper>,
          },
          {
            path: '/loans/:id',
            element: <SuspenseWrapper><LoanDetailPage /></SuspenseWrapper>,
          },
          {
            path: '/dashboard/staff',
            element: <SuspenseWrapper><StaffDashboardPage /></SuspenseWrapper>,
          },
          {
            path: '/tasks',
            element: <SuspenseWrapper><TaskListPage /></SuspenseWrapper>,
          },
          {
            path: '/tasks/:id',
            element: <SuspenseWrapper><TaskDetailPage /></SuspenseWrapper>,
          },
          {
            path: '/profile',
            element: <SuspenseWrapper><ProfilePage /></SuspenseWrapper>,
          },
          {
            path: '/settings',
            element: <OwnerRoute><SuspenseWrapper><SettingsPage /></SuspenseWrapper></OwnerRoute>,
          },
          {
            path: '/exchange-rates',
            element: <OwnerRoute><SuspenseWrapper><ExchangeRatesPage /></SuspenseWrapper></OwnerRoute>,
          },
          {
            path: '/staff-groups',
            element: <Navigate to="/settings" replace />,
          },
          {
            path: '/analytics',
            element: <PermissionRoute entity="analytics"><SuspenseWrapper><AnalyticsPage /></SuspenseWrapper></PermissionRoute>,
          },
          {
            path: '/reports',
            element: <SuspenseWrapper><ReportsPage /></SuspenseWrapper>,
          },
          {
            path: '/notifications',
            element: <SuspenseWrapper><NotificationListPage /></SuspenseWrapper>,
          },
          {
            path: '/audit-logs',
            element: <PermissionRoute entity="auditlogs"><SuspenseWrapper><AuditLogPage /></SuspenseWrapper></PermissionRoute>,
          },
          {
            path: '/loan-preview',
            element: <OwnerRoute><SuspenseWrapper><LoanPreviewCalculatorPage /></SuspenseWrapper></OwnerRoute>,
          },
        ],
      },
    ],
  },
  {
    path: '/unauthorized',
    element: <SuspenseWrapper><UnauthorizedPage /></SuspenseWrapper>,
  },
  {
    path: '*',
    element: <SuspenseWrapper><NotFoundPage /></SuspenseWrapper>,
  },
])
