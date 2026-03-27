import axios, { AxiosError } from 'axios'
import { useAuthStore } from '@/stores/auth.store'
import { queryClient } from '@/lib/query-client'

const apiClient = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || ''}/api/v1`,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true, // Send cookies with requests
})

// Request interceptor: attach JWT
apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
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
      } catch (refreshError) {
        // Only logout when the refresh endpoint explicitly returns 401
        // (token truly expired). Network/server errors should not force logout.
        if (refreshError instanceof AxiosError && refreshError.response?.status === 401) {
          useAuthStore.getState().logout()
          queryClient.clear()
          window.location.href = '/'
        }
        return Promise.reject(refreshError)
      }
    }

    return Promise.reject(error)
  }
)

export default apiClient
