export type NotificationType = 'REPAYMENT_REMINDER' | 'OVERDUE_ALERT' | 'MATURITY_WARNING' | 'PAYMENT_RECEIVED' | 'DISBURSEMENT_CONFIRM' | 'TASK_ASSIGNED' | 'SYSTEM_ALERT'
export type NotificationChannel = 'EMAIL' | 'SMS' | 'IN_APP'
export type DeliveryStatus = 'PENDING' | 'SENT' | 'DELIVERED' | 'FAILED'

export interface Notification {
  id: string
  userId: string
  type: NotificationType
  channel: NotificationChannel
  title: string
  message: string
  referenceType?: string
  referenceId?: string
  isRead: boolean
  sentAt?: string
  deliveryStatus: DeliveryStatus
  createdAt: string
}
