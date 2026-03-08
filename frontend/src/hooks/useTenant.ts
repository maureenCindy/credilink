import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/lib/query-keys'
import { tenantApi } from '@/api/tenant.api'
import { useTenantStore } from '@/stores/tenant.store'
import { useEffect } from 'react'

export function usePlanUsage() {
  const setUsage = useTenantStore((s) => s.setUsage)

  const query = useQuery({
    queryKey: queryKeys.tenant.usage,
    queryFn: async () => {
      const { data } = await tenantApi.getUsage()
      return data.data
    },
  })

  useEffect(() => {
    if (query.data) {
      setUsage(query.data)
    }
  }, [query.data, setUsage])

  return query
}

export function useTenantInfo() {
  return useQuery({
    queryKey: queryKeys.tenant.current,
    queryFn: async () => {
      const { data } = await tenantApi.getCurrent()
      return data.data
    },
  })
}
