import axios from 'axios'
import { useAuthStore } from '@/stores/auth.store'
import { queryClient } from '@/lib/query-client'

const apiClient = axios.create({
  baseURL: '/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor: attach JWT
apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Response interceptor: handle 401 + auto-refresh
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true

      const refreshToken = useAuthStore.getState().refreshToken
      if (refreshToken) {
        try {
          const response = await axios.post('/api/v1/auth/refresh', {
            refreshToken,
          })
          const { accessToken, refreshToken: newRefreshToken, user, tenant } =
            response.data.data
          useAuthStore.getState().setAuth(accessToken, newRefreshToken, user, tenant)
          originalRequest.headers.Authorization = `Bearer ${accessToken}`
          return apiClient(originalRequest)
        } catch {
          useAuthStore.getState().logout()
          queryClient.clear()
          window.location.href = '/login'
        }
      } else {
        useAuthStore.getState().logout()
        queryClient.clear()
        window.location.href = '/login'
      }
    }

    return Promise.reject(error)
  }
)

export default apiClient
