import { and, desc, eq, lt, or } from 'drizzle-orm'
import type { DbProvider } from '../db/DbProvider.js'
import { movies, notifications, reviews, users } from '../db/schema.js'
import { Notification } from '../../domain/notification/Notification.js'
import type { INotificationRepository, NotificationCursor, NotificationWithDetail } from '../../domain/notification/INotificationRepository.js'

export class DrizzleNotificationRepository implements INotificationRepository {
  constructor(private readonly dbProvider: DbProvider) {}

  async saveAll(items: Notification[]): Promise<void> {
    if (items.length === 0) return
    await this.dbProvider.current().insert(notifications).values(items.map((n) => ({
      id: n.id,
      recipientId: n.recipientId,
      reviewId: n.reviewId,
      readAt: n.readAt,
      createdAt: n.createdAt,
    }))).onConflictDoNothing()
  }

  async findById(id: string): Promise<Notification | null> {
    const [row] = await this.dbProvider.current().select().from(notifications).where(eq(notifications.id, id))
    if (!row) return null
    return new Notification(row.id, row.recipientId, row.reviewId, row.readAt, row.createdAt)
  }

  async findPageByRecipientId(recipientId: string, limit: number, cursor: NotificationCursor | null): Promise<NotificationWithDetail[]> {
    // 作成日時が同じ通知があっても取りこぼさないよう、日時が同じならidで比較する
    const olderThanCursor = cursor
      ? or(
          lt(notifications.createdAt, cursor.createdAt),
          and(eq(notifications.createdAt, cursor.createdAt), lt(notifications.id, cursor.id)),
        )
      : undefined

    const rows = await this.dbProvider.current()
      .select({
        notification: notifications,
        reviewer: { id: users.id, name: users.name },
        movie: { id: movies.id, title: movies.title },
        score: reviews.score,
      })
      .from(notifications)
      .innerJoin(reviews, eq(notifications.reviewId, reviews.id))
      .innerJoin(users, eq(reviews.userId, users.id))
      .innerJoin(movies, eq(reviews.movieId, movies.id))
      .where(and(eq(notifications.recipientId, recipientId), olderThanCursor))
      .orderBy(desc(notifications.createdAt), desc(notifications.id))
      .limit(limit)

    return rows.map(({ notification: n, reviewer, movie, score }) => ({
      notification: new Notification(n.id, n.recipientId, n.reviewId, n.readAt, n.createdAt),
      reviewer,
      movie,
      score,
    }))
  }

  async markAsRead(id: string, readAt: Date): Promise<void> {
    await this.dbProvider.current().update(notifications).set({ readAt }).where(eq(notifications.id, id))
  }
}
