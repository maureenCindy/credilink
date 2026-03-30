import { useEffect } from 'react'
import { GoogleOAuthProvider } from '@react-oauth/google'
import { IAMProvider } from '@mpofusindie/iam-react'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router-dom'
import { Toaster } from 'sonner'
import { queryClient } from '@/lib/query-client'
import { router } from '@/routes'
import { useAuthStore } from '@/stores/auth.store'
import { usePortfolioStore } from '@/stores/portfolio.store'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''
const IAM_API_URL = `${import.meta.env.VITE_API_URL || ''}/api/iam/v1`

export default function App() {
  const bootstrap = useAuthStore((s) => s.bootstrap)
  const accessToken = useAuthStore((s) => s.accessToken)
  const activePortfolioId = usePortfolioStore((s) => s.activePortfolioId)

  useEffect(() => {
    bootstrap()
  }, [bootstrap])

  return (
    <ErrorBoundary>
      <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
        <QueryClientProvider client={queryClient}>
          <IAMProvider
            config={{
              apiUrl: IAM_API_URL,
              token: accessToken || '',
              scopeId: activePortfolioId || undefined,
            }}
          >
            <RouterProvider router={router} />
            <Toaster position="top-right" richColors />
          </IAMProvider>
        </QueryClientProvider>
      </GoogleOAuthProvider>
    </ErrorBoundary>
  )
}
