import { describe, it, expect, beforeAll, afterAll, afterEach } from '@jest/globals'
import { randomUUID } from 'crypto'
import { eq } from 'drizzle-orm'
import { startTestDb, stopTestDb, truncateAll, createTestUser, createTestMovie, TestDb } from '../../../jest/integration/testDb.js'
import { NotifyFollowers } from './NotifyFollowers.js'
import { GetNotifications } from './GetNotifications.js'
import { MarkNotificationAsRead } from './MarkNotificationAsRead.js'
import { DrizzleUnitOfWork } from '../../infrastructure/db/DrizzleUnitOfWork.js'
import { DrizzleReviewRepository } from '../../infrastructure/repository/DrizzleReviewRepository.js'
import { DrizzleFollowRepository } from '../../infrastructure/repository/DrizzleFollowRepository.js'
import { DrizzleNotificationRepository } from '../../infrastructure/repository/DrizzleNotificationRepository.js'
import { follows, notifications, reviews } from '../../infrastructure/db/schema.js'

describe('フォロワー通知（DB込み）', () => {
  let testDb: TestDb

  beforeAll(async () => {
    testDb = await startTestDb()
  }, 60_000)

  afterEach(async () => {
    await truncateAll(testDb.db)
  })

  afterAll(async () => {
    await stopTestDb(testDb)
  })

  const setup = async () => {
    const provider = new DrizzleUnitOfWork(testDb.db)
    const notificationRepository = new DrizzleNotificationRepository(provider)
    const alice = await createTestUser(testDb.db, { name: 'Alice' })
    const bob = await createTestUser(testDb.db, { name: 'Bob' })
    const carol = await createTestUser(testDb.db, { name: 'Carol' })
    await testDb.db.insert(follows).values({ followerId: bob.id, followeeId: alice.id })
    return {
      alice,
      bob,
      carol,
      notifyFollowers: new NotifyFollowers(
        new DrizzleReviewRepository(provider),
        new DrizzleFollowRepository(provider),
        notificationRepository,
      ),
      getNotifications: new GetNotifications(notificationRepository),
      markAsRead: new MarkNotificationAsRead(notificationRepository),
    }
  }

  const postReview = async (userId: string, title: string) => {
    const movie = await createTestMovie(testDb.db, { title })
    const id = randomUUID()
    await testDb.db.insert(reviews).values({ id, userId, movieId: movie.id, score: 4.5 })
    return id
  }

  it('フォロワーにだけ届き、2回実行しても増えない', async () => {
    const { alice, bob, carol, notifyFollowers, getNotifications } = await setup()
    const reviewId = await postReview(alice.id, 'インターステラー')

    await notifyFollowers.execute(reviewId)
    await notifyFollowers.execute(reviewId)

    const { items } = await getNotifications.execute(bob.id, null)
    expect(items).toHaveLength(1)
    expect(items[0].reviewer.name).toBe('Alice')
    expect(items[0].movie.title).toBe('インターステラー')
    expect(items[0].score).toBe(4.5)
    expect((await getNotifications.execute(carol.id, null)).items).toHaveLength(0)
  })

  it('20件を超えると、cursorで続きを重複なく取れる', async () => {
    const { alice, bob, notifyFollowers, getNotifications } = await setup()
    for (let i = 0; i < 25; i++) {
      await notifyFollowers.execute(await postReview(alice.id, `映画${i}`))
    }

    const first = await getNotifications.execute(bob.id, null)
    const second = await getNotifications.execute(bob.id, first.nextCursor)

    expect(first.items).toHaveLength(20)
    expect(second.items).toHaveLength(5)
    expect(second.nextCursor).toBeNull()
    const ids = [...first.items, ...second.items].map((item) => item.notification.id)
    expect(new Set(ids).size).toBe(25)
  })

  it('cursorの通知が削除されても、続きを取れる', async () => {
    const { alice, bob, notifyFollowers, getNotifications } = await setup()
    for (let i = 0; i < 25; i++) {
      await notifyFollowers.execute(await postReview(alice.id, `映画${i}`))
    }

    const first = await getNotifications.execute(bob.id, null)
    await testDb.db.delete(notifications).where(eq(notifications.id, first.nextCursor!.id))
    const second = await getNotifications.execute(bob.id, first.nextCursor)

    expect(second.items).toHaveLength(5)
  })

  it('本人は既読にできるが、他人は404', async () => {
    const { alice, bob, carol, notifyFollowers, getNotifications, markAsRead } = await setup()
    await notifyFollowers.execute(await postReview(alice.id, '映画'))
    const [item] = (await getNotifications.execute(bob.id, null)).items

    await expect(markAsRead.execute(carol.id, item.notification.id)).rejects.toMatchObject({ statusCode: 404 })
    await markAsRead.execute(bob.id, item.notification.id)

    const [row] = await testDb.db.select().from(notifications)
    expect(row.readAt).not.toBeNull()
  })

  it('レビューを削除すると通知も消え、後から配っても失敗しない', async () => {
    const { alice, notifyFollowers } = await setup()
    const reviewId = await postReview(alice.id, '映画')
    await notifyFollowers.execute(reviewId)

    await testDb.db.delete(reviews)
    await notifyFollowers.execute(reviewId)

    expect(await testDb.db.select().from(notifications)).toHaveLength(0)
  })
})
