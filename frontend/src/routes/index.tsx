import { createBrowserRouter, Navigate } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import { ProtectedRoute } from './ProtectedRoute'

// Lazy loaded pages
const LoginPage = lazy(() => import('@/pages/auth/LoginPage'))
const SignupPage = lazy(() => import('@/pages/auth/SignupPage'))
const InviteAcceptPage = lazy(() => import('@/pages/auth/InviteAcceptPage'))
const AppLayout = lazy(() => import('@/components/layout/AppLayout'))
const AdminDashboardPage = lazy(() => import('@/pages/dashboard/AdminDashboardPage'))
const ForgotPasswordPage = lazy(() => import('@/pages/auth/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('@/pages/auth/ResetPasswordPage'))
const InvestorListPage = lazy(() => import('@/pages/investors/InvestorListPage'))
const InvestorOnboardingPage = lazy(() => import('@/pages/investors/InvestorOnboardingPage'))
const InvestorDetailPage = lazy(() => import('@/pages/investors/InvestorDetailPage'))
const LoanListPage = lazy(() => import('@/pages/loans/LoanListPage'))
const CreateLoanPage = lazy(() => import('@/pages/loans/CreateLoanPage'))
const LoanDetailPage = lazy(() => import('@/pages/loans/LoanDetailPage'))
const LoanOfficerDashboardPage = lazy(() => import('@/pages/dashboard/LoanOfficerDashboardPage'))
const TenantSettingsPage = lazy(() => import('@/pages/settings/TenantSettingsPage'))
const ProfileSettingsPage = lazy(() => import('@/pages/settings/ProfileSettingsPage'))
const SubscriptionPage = lazy(() => import('@/pages/settings/SubscriptionPage'))
const AuditLogPage = lazy(() => import('@/pages/audit/AuditLogPage'))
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
    path: '/login',
    element: <SuspenseWrapper><LoginPage /></SuspenseWrapper>,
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
    path: '/forgot-password',
    element: <SuspenseWrapper><ForgotPasswordPage /></SuspenseWrapper>,
  },
  {
    path: '/reset-password',
    element: <SuspenseWrapper><ResetPasswordPage /></SuspenseWrapper>,
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <SuspenseWrapper><AppLayout /></SuspenseWrapper>,
        children: [
          {
            path: '/',
            element: <Navigate to="/dashboard" replace />,
          },
          {
            path: '/dashboard',
            element: <SuspenseWrapper><AdminDashboardPage /></SuspenseWrapper>,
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
            path: '/dashboard/loan-officer',
            element: <SuspenseWrapper><LoanOfficerDashboardPage /></SuspenseWrapper>,
          },
          {
            path: '/settings',
            element: <SuspenseWrapper><TenantSettingsPage /></SuspenseWrapper>,
          },
          {
            path: '/settings/profile',
            element: <SuspenseWrapper><ProfileSettingsPage /></SuspenseWrapper>,
          },
          {
            path: '/settings/subscription',
            element: <SuspenseWrapper><SubscriptionPage /></SuspenseWrapper>,
          },
          {
            path: '/audit-logs',
            element: <SuspenseWrapper><AuditLogPage /></SuspenseWrapper>,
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
