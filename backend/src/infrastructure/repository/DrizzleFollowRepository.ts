import { eq, and } from 'drizzle-orm'
import type { DbProvider } from '../db/DbProvider.js'
import { follows, users } from '../db/schema.js'
import { Follow } from '../../domain/follow/Follow.js'
import { User } from '../../domain/user/User.js'
import type { IFollowRepository } from '../../domain/follow/IFollowRepository.js'

export class DrizzleFollowRepository implements IFollowRepository {
  constructor(private readonly dbProvider: DbProvider) {}

  async save(follow: Follow): Promise<void> {
    await this.dbProvider.current().insert(follows).values({
      followerId: follow.followerId,
      followeeId: follow.followeeId,
    }).onConflictDoNothing()
  }

  async delete(followerId: string, followeeId: string): Promise<void> {
    await this.dbProvider.current().delete(follows).where(
      and(
        eq(follows.followerId, followerId),
        eq(follows.followeeId, followeeId),
      )
    )
  }

  async findFolloweesByFollowerId(followerId: string): Promise<User[]> {
    const rows = await this.dbProvider.current()
      .select({ user: users })
      .from(follows)
      .innerJoin(users, eq(follows.followeeId, users.id))
      .where(eq(follows.followerId, followerId))

    return rows.map(row => new User(row.user.id, row.user.name, row.user.email ?? null, row.user.birthdate ?? null, row.user.snsUrl ?? null, row.user.avatarUrl ?? null, row.user.createdAt))
  }

  async findFollowerIdsByFolloweeId(followeeId: string): Promise<string[]> {
    const rows = await this.dbProvider.current()
      .select({ followerId: follows.followerId })
      .from(follows)
      .where(eq(follows.followeeId, followeeId))

    return rows.map(row => row.followerId)
  }
}
