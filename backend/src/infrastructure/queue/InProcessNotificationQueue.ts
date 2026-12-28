import type { INotificationQueue } from '../../domain/notification/INotificationQueue.js'
import type { NotifyFollowers } from '../../application/notification/NotifyFollowers.js'

// リクエストの中でそのまま配る暫定実装。Cloud Tasks版に置き換える（docs/roadmap.md）
export class InProcessNotificationQueue implements INotificationQueue {
  constructor(private readonly notifyFollowers: NotifyFollowers) {}

  async enqueueReviewCreated(reviewId: string): Promise<void> {
    await this.notifyFollowers.execute(reviewId)
  }
}
