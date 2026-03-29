import axios from 'axios'
import { useAuthStore } from '@/stores/auth.store'
import { usePortfolioStore } from '@/stores/portfolio.store'
import { queryClient } from '@/lib/query-client'

const apiClient = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || ''}/api/v1`,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true, // Send cookies with requests
})

// Request interceptor: attach JWT + portfolio scope
apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  // Send active portfolio ID for IAM scoped RBAC
  const portfolioId = usePortfolioStore.getState().activePortfolioId
  if (portfolioId) {
    config.headers['X-Portfolio-Id'] = portfolioId
  }

  return config
})

// Response interceptor: handle 401 + auto-refresh via cookie
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config

    const isAuthEndpoint = originalRequest.url?.startsWith('/auth/')
    if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true

      try {
        // Refresh token is in httpOnly cookie — no body needed
        // Refresh via IAM endpoint
        const response = await axios.post(`${import.meta.env.VITE_API_URL || ''}/api/iam/v1/auth/refresh`, {}, {
          withCredentials: true,
        })
        const { accessToken } = response.data
        useAuthStore.getState().setAccessToken(accessToken)
        originalRequest.headers.Authorization = `Bearer ${accessToken}`
        return apiClient(originalRequest)
      } catch {
        // Refresh failed — silently clear auth state.
        // ProtectedRoute will redirect to login on next render.
        // Do NOT hard-redirect — that causes a reload loop.
        useAuthStore.getState().logout()
        queryClient.clear()
        return Promise.reject(error)
      }
    }

    return Promise.reject(error)
  }
)

export default apiClient
