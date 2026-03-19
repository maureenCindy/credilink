import { useAuthStore } from '@/stores/auth.store'
import { tenantApi } from '@/api/tenant.api'

/** After tenant update, sync the auth store's tenant summary so sidebar etc. reflect changes */
export function syncAuthStoreTenant() {
  const { accessToken, user, tenant } = useAuthStore.getState()
  if (!accessToken || !user || !tenant) return
  // Re-fetch fresh tenant data and update auth store name
  tenantApi.getCurrent().then((res) => {
    const t = res.data.data
    useAuthStore.getState().setAuth(accessToken, user, { ...tenant, name: t.name, slug: t.slug })
  }).catch(() => {})
}
