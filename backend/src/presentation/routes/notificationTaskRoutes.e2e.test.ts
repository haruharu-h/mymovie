import { describe, it, expect, jest, beforeEach, afterEach } from '@jest/globals'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../../buildApp.js'
import { AppError } from '../../domain/shared/AppError.js'
import type { NotifyFollowers } from '../../application/notification/NotifyFollowers.js'
import { NOTIFY_FOLLOWERS_TASK_PATH } from './notificationTaskRoutes.js'

describe('notificationTaskRoutes (E2E)', () => {
  const reviewId = '3f1c2b7e-9a4d-4c1e-8f2a-1b2c3d4e5f60'
  let execute: jest.Mock<NotifyFollowers['execute']>
  let authorized: boolean
  let app: FastifyInstance

  beforeEach(() => {
    execute = jest.fn<NotifyFollowers['execute']>()
    authorized = true
    app = buildApp(
      {
        notificationTask: {
          notifyFollowers: { execute } as unknown as NotifyFollowers,
          authenticateCloudTasks: async () => {
            if (!authorized) throw new AppError('認証に失敗しました', 401)
          },
        },
      },
      { logger: false, forceFlushTelemetry: false },
    )
  })

  afterEach(async () => {
    await app.close()
  })

  const post = () => app.inject({ method: 'POST', url: NOTIFY_FOLLOWERS_TASK_PATH, payload: { reviewId } })

  it('204 で通知を配る', async () => {
    const res = await post()

    expect(res.statusCode).toBe(204)
    expect(execute).toHaveBeenCalledWith(reviewId)
  })

  it('認証に失敗したら配らない', async () => {
    authorized = false

    expect((await post()).statusCode).toBe(401)
    expect(execute).not.toHaveBeenCalled()
  })

  it('配るのに失敗したら 500（Cloud Tasksがやり直す）', async () => {
    execute.mockRejectedValue(new Error('db down'))

    expect((await post()).statusCode).toBe(500)
  })
})
