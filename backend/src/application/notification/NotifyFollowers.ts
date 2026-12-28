import { randomUUID } from 'crypto'
import { Notification } from '../../domain/notification/Notification.js'
import type { INotificationRepository } from '../../domain/notification/INotificationRepository.js'
import type { IReviewRepository } from '../../domain/review/IReviewRepository.js'
import type { IFollowRepository } from '../../domain/follow/IFollowRepository.js'

// 1回のINSERTで書く件数。フォロワーが多くても1文が巨大にならないように区切る
const BATCH_SIZE = 1000

export class NotifyFollowers {
  constructor(
    private readonly reviewRepository: IReviewRepository,
    private readonly followRepository: IFollowRepository,
    private readonly notificationRepository: INotificationRepository,
  ) {}

  async execute(reviewId: string): Promise<void> {
    const review = await this.reviewRepository.findById(reviewId)
    // 配る前に削除された場合は、やり直しても意味がないので正常終了にする
    if (!review) return

    const followerIds = await this.followRepository.findFollowerIdsByFolloweeId(review.userId)
    const now = new Date()

    for (let i = 0; i < followerIds.length; i += BATCH_SIZE) {
      const batch = followerIds
        .slice(i, i + BATCH_SIZE)
        .map((followerId) => new Notification(randomUUID(), followerId, review.id, null, now))
      await this.notificationRepository.saveAll(batch)
    }
  }
}
