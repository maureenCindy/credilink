import { describe, it, expect, beforeEach } from 'vitest'
import { useAuthStore, useUser, useIsAuthenticated, useTenantInfo, useUserRole } from '../auth.store'
import { renderHook, act } from '@testing-library/react'
import type { User, TenantInfo } from '@/types/auth.types'

const mockUser: User = {
  id: 'user-1',
  email: 'test@example.com',
  firstName: 'John',
  lastName: 'Doe',
  role: 'OWNER',
  isActive: true,
  is2faEnabled: false,
  tenantId: 'tenant-1',
  status: 'Active',
}

const mockTenant: TenantInfo = {
  id: 'tenant-1',
  name: 'Test Org',
  slug: 'test-org',
  subscriptionTier: 'STARTER',
  onboardingCompleted: false,
}

describe('useAuthStore', () => {
  beforeEach(() => {
    // Reset store to initial state
    useAuthStore.setState({
      accessToken: null,
      user: null,
      tenant: null,
      isAuthenticated: false,
    })
  })

  it('has correct initial state', () => {
    const state = useAuthStore.getState()
    expect(state.isAuthenticated).toBe(false)
    expect(state.user).toBeNull()
    expect(state.accessToken).toBeNull()
    expect(state.tenant).toBeNull()
  })

  it('setAuth sets user, token, tenant, and isAuthenticated', () => {
    const { setAuth } = useAuthStore.getState()
    act(() => {
      setAuth('access-token', mockUser, mockTenant)
    })

    const state = useAuthStore.getState()
    expect(state.isAuthenticated).toBe(true)
    expect(state.user).toEqual(mockUser)
    expect(state.accessToken).toBe('access-token')
    expect(state.tenant).toEqual(mockTenant)
  })

  it('setAccessToken updates only access token', () => {
    const { setAuth, setAccessToken } = useAuthStore.getState()
    act(() => {
      setAuth('old-access', mockUser, mockTenant)
    })
    act(() => {
      setAccessToken('new-access')
    })

    const state = useAuthStore.getState()
    expect(state.accessToken).toBe('new-access')
    expect(state.user).toEqual(mockUser)
    expect(state.isAuthenticated).toBe(true)
  })

  it('logout resets everything to initial state', () => {
    const { setAuth, logout } = useAuthStore.getState()
    act(() => {
      setAuth('access-token', mockUser, mockTenant)
    })
    act(() => {
      logout()
    })

    const state = useAuthStore.getState()
    expect(state.isAuthenticated).toBe(false)
    expect(state.user).toBeNull()
    expect(state.accessToken).toBeNull()
    expect(state.tenant).toBeNull()
  })
})

describe('auth selectors', () => {
  beforeEach(() => {
    useAuthStore.setState({
      accessToken: null,
      user: null,
      tenant: null,
      isAuthenticated: false,
    })
  })

  it('useIsAuthenticated returns false initially', () => {
    const { result } = renderHook(() => useIsAuthenticated())
    expect(result.current).toBe(false)
  })

  it('useUser returns null initially', () => {
    const { result } = renderHook(() => useUser())
    expect(result.current).toBeNull()
  })

  it('useTenantInfo returns null initially', () => {
    const { result } = renderHook(() => useTenantInfo())
    expect(result.current).toBeNull()
  })

  it('useUserRole returns undefined initially', () => {
    const { result } = renderHook(() => useUserRole())
    expect(result.current).toBeUndefined()
  })

  it('selectors reflect state after setAuth', () => {
    act(() => {
      useAuthStore.getState().setAuth('access', mockUser, mockTenant)
    })

    const { result: authResult } = renderHook(() => useIsAuthenticated())
    const { result: userResult } = renderHook(() => useUser())
    const { result: tenantResult } = renderHook(() => useTenantInfo())
    const { result: roleResult } = renderHook(() => useUserRole())

    expect(authResult.current).toBe(true)
    expect(userResult.current).toEqual(mockUser)
    expect(tenantResult.current).toEqual(mockTenant)
    expect(roleResult.current).toBe('OWNER')
  })
})
