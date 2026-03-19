import { useEffect, useRef } from 'react'
import { Client } from '@stomp/stompjs'
import { useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/stores/auth.store'
import { useNotificationStore } from '@/stores/notification.store'
import { queryKeys } from '@/lib/query-keys'

const WS_BASE_URL = import.meta.env.VITE_API_URL?.replace(/\/api\/v1\/?$/, '') ?? 'http://localhost:8081'

export function useWebSocket() {
  const clientRef = useRef<Client | null>(null)
  const queryClient = useQueryClient()
  const accessToken = useAuthStore((s) => s.accessToken)
  const user = useAuthStore((s) => s.user)
  const setUnreadCount = useNotificationStore((s) => s.setUnreadCount)

  useEffect(() => {
    if (!accessToken || !user?.id) return

    const wsUrl = WS_BASE_URL.replace(/^http/, 'ws') + '/ws'

    const client = new Client({
      brokerURL: wsUrl,
      connectHeaders: {
        Authorization: `Bearer ${accessToken}`,
      },
      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      debug: (msg) => {
        if (import.meta.env.DEV) {
          console.debug('[STOMP]', msg)
        }
      },
    })

    client.onConnect = () => {
      client.subscribe(`/topic/notifications/${user.id}`, (message) => {
        try {
          JSON.parse(message.body)

          // Increment unread count optimistically
          const currentCount = useNotificationStore.getState().unreadCount
          setUnreadCount(currentCount + 1)

          // Invalidate queries so the list refreshes
          queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all })
          queryClient.invalidateQueries({ queryKey: queryKeys.notifications.unreadCount })
        } catch {
          // Malformed notification — ignored in production
        }
      })
    }

    client.onStompError = (frame) => {
      if (import.meta.env.DEV) {
        console.error('STOMP error:', frame.headers['message'], frame.body)
      }
    }

    client.activate()
    clientRef.current = client

    return () => {
      if (clientRef.current?.active) {
        clientRef.current.deactivate()
      }
      clientRef.current = null
    }
  }, [accessToken, user?.id, queryClient, setUnreadCount])
}
