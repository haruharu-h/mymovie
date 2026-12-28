import type { INotificationRepository, NotificationWithDetail } from '../../domain/notification/INotificationRepository.js'

const PAGE_SIZE = 20

export type NotificationPage = {
  items: NotificationWithDetail[]
  nextCursor: string | null
}

export class GetNotifications {
  constructor(private readonly notificationRepository: INotificationRepository) {}

  async execute(userId: string, cursor: string | null): Promise<NotificationPage> {
    // 1件多く取り、次のページがあるかを判定する
    const rows = await this.notificationRepository.findPageByRecipientId(userId, PAGE_SIZE + 1, cursor)
    const items = rows.slice(0, PAGE_SIZE)
    const nextCursor = rows.length > PAGE_SIZE ? items[items.length - 1].notification.id : null
    return { items, nextCursor }
  }
}
