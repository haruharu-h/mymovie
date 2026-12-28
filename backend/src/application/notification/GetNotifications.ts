import type { INotificationRepository, NotificationCursor, NotificationWithDetail } from '../../domain/notification/INotificationRepository.js'

const PAGE_SIZE = 20

export type NotificationPage = {
  items: NotificationWithDetail[]
  nextCursor: NotificationCursor | null
}

export class GetNotifications {
  constructor(private readonly notificationRepository: INotificationRepository) {}

  async execute(userId: string, cursor: NotificationCursor | null): Promise<NotificationPage> {
    // 1件多く取り、次のページがあるかを判定する
    const rows = await this.notificationRepository.findPageByRecipientId(userId, PAGE_SIZE + 1, cursor)
    const items = rows.slice(0, PAGE_SIZE)
    const last = items[items.length - 1]?.notification
    const nextCursor = rows.length > PAGE_SIZE ? { createdAt: last.createdAt, id: last.id } : null
    return { items, nextCursor }
  }
}
