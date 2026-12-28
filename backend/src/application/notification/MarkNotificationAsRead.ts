import { AppError } from '../../domain/shared/AppError.js'
import type { INotificationRepository } from '../../domain/notification/INotificationRepository.js'

export class MarkNotificationAsRead {
  constructor(private readonly notificationRepository: INotificationRepository) {}

  async execute(userId: string, notificationId: string): Promise<void> {
    const notification = await this.notificationRepository.findById(notificationId)
    // 他人の通知は存在も教えないため、403ではなく404にする
    if (!notification || !notification.canBeReadBy(userId)) {
      throw new AppError('通知が見つかりません', 404)
    }
    if (notification.readAt) return

    await this.notificationRepository.markAsRead(notificationId, new Date())
  }
}
