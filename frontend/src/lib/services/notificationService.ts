import { apiClient } from '@/lib/apiClient'
import type { Notification } from '@/types/notification'

export function getNotifications(cursor: string | null): Promise<{ notifications: Notification[]; nextCursor: string | null }> {
  const query = cursor ? `?cursor=${cursor}` : ''
  return apiClient(`/api/notifications${query}`)
}

export function markNotificationAsRead(id: string): Promise<void> {
  return apiClient(`/api/notifications/${id}/read`, { method: 'PATCH' })
}
