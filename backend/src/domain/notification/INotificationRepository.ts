import type { Notification } from './Notification.js'

// 一覧表示に必要な情報。通知はreviewIdしか持たないため、読むときにたどる
export type NotificationWithDetail = {
  notification: Notification
  reviewer: { id: string; name: string }
  movie: { id: string; title: string }
  score: number
}

export interface INotificationRepository {
  // 同じ(recipientId, reviewId)が既にあれば無視する（再実行しても二重にならない）
  saveAll(notifications: Notification[]): Promise<void>
  findById(id: string): Promise<Notification | null>
  // 新しい順。cursorを渡すと、その通知より古いものを返す
  findPageByRecipientId(recipientId: string, limit: number, cursor: string | null): Promise<NotificationWithDetail[]>
  markAsRead(id: string, readAt: Date): Promise<void>
}
