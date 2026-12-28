import type { Notification } from './Notification.js'

export type NotificationReviewer = {
  id: string
  name: string
}

export type NotificationMovie = {
  id: string
  title: string
}

// 一覧表示に必要な情報。通知はreviewIdしか持たないため、読むときにたどる
export type NotificationWithDetail = {
  notification: Notification
  reviewer: NotificationReviewer
  movie: NotificationMovie
  score: number
}

// 「ここまで読んだ」位置。その通知が削除されても続きを取れるよう、値そのものを持つ
export type NotificationCursor = {
  createdAt: Date
  id: string
}

export interface INotificationRepository {
  // 同じ(recipientId, reviewId)が既にあれば無視する（再実行しても二重にならない）
  saveAll(notifications: Notification[]): Promise<void>
  findById(id: string): Promise<Notification | null>
  // 新しい順。cursorを渡すと、その位置より古いものを返す
  findPageByRecipientId(recipientId: string, limit: number, cursor: NotificationCursor | null): Promise<NotificationWithDetail[]>
  markAsRead(id: string, readAt: Date): Promise<void>
}
