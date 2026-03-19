import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { notificationsApi } from '@/api/notifications.api'
import { queryKeys } from '@/lib/query-keys'
import { useNotificationStore } from '@/stores/notification.store'
import { useEffect } from 'react'
import { getErrorMessage } from '@/lib/api-error'

interface NotificationListParams {
  page?: number
  size?: number
}

export function useNotifications(params?: NotificationListParams) {
  return useQuery({
    queryKey: queryKeys.notifications.list(params?.page),
    queryFn: () => notificationsApi.getAll(params).then((res) => res.data),
  })
}

export function useUnreadCount() {
  const setUnreadCount = useNotificationStore((s) => s.setUnreadCount)

  const query = useQuery({
    queryKey: queryKeys.notifications.unreadCount,
    queryFn: () => notificationsApi.getUnreadCount().then((res) => res.data),
    refetchInterval: 120_000,
  })

  useEffect(() => {
    if (query.data?.data?.count != null) {
      setUnreadCount(query.data.data.count)
    }
  }, [query.data, setUnreadCount])

  return query
}

export function useMarkAsRead() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => notificationsApi.markAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.unreadCount })
    },
  })
}

export function useMarkAllAsRead() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => notificationsApi.markAllAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.unreadCount })
      toast.success('All notifications marked as read')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to mark notifications as read'))
    },
  })
}
