import { describe, it, expect, jest, beforeEach } from '@jest/globals'
import type { Logger } from 'pino'
import { CreateReview } from './CreateReview.js'
import { AppError } from '../../domain/shared/AppError.js'
import type { IReviewRepository } from '../../domain/review/IReviewRepository.js'
import type { INotificationQueue } from '../../domain/notification/INotificationQueue.js'

describe('CreateReview', () => {
  let reviewRepository: jest.Mocked<IReviewRepository>
  let logger: jest.Mocked<Logger>
  let notificationQueue: jest.Mocked<INotificationQueue>
  let createReview: CreateReview

  beforeEach(() => {
    reviewRepository = {
      findAllByUserId: jest.fn<IReviewRepository['findAllByUserId']>(),
      findAllByMovieId: jest.fn<IReviewRepository['findAllByMovieId']>(),
      findById: jest.fn<IReviewRepository['findById']>(),
      save: jest.fn<IReviewRepository['save']>(),
      update: jest.fn<IReviewRepository['update']>(),
      delete: jest.fn<IReviewRepository['delete']>(),
    }
    logger = { info: jest.fn(), error: jest.fn() } as unknown as jest.Mocked<Logger>
    notificationQueue = { enqueueReviewCreated: jest.fn<INotificationQueue['enqueueReviewCreated']>() }
    createReview = new CreateReview(reviewRepository, notificationQueue, logger)
  })

  it('有効なスコアなら Review を保存する', async () => {
    await createReview.execute('user-1', 'movie-1', 3.5)

    expect(reviewRepository.save).toHaveBeenCalledTimes(1)
    const saved = reviewRepository.save.mock.calls[0][0]
    expect(saved.userId).toBe('user-1')
    expect(saved.movieId).toBe('movie-1')
    expect(saved.score.value).toBe(3.5)
    expect(logger.info).toHaveBeenCalledWith(
      expect.objectContaining({ movieId: 'movie-1', creationResult: 'created' }),
      expect.any(String),
    )
  })

  it('無効なスコアなら AppError(400) を投げ、保存しない・infoログも出さない', async () => {
    expect.assertions(4)
    try {
      await createReview.execute('user-1', 'movie-1', 99)
    } catch (e) {
      expect(e).toBeInstanceOf(AppError)
      expect((e as AppError).statusCode).toBe(400)
    }
    expect(reviewRepository.save).not.toHaveBeenCalled()
    expect(logger.info).not.toHaveBeenCalled()
  })

  it('重複投稿なら保存時の AppError(409) をそのまま投げ直し、infoログは出さない', async () => {
    reviewRepository.save.mockRejectedValue(new AppError('この映画はすでにレビュー済みです', 409))

    expect.assertions(3)
    try {
      await createReview.execute('user-1', 'movie-1', 3.5)
    } catch (e) {
      expect(e).toBeInstanceOf(AppError)
      expect((e as AppError).statusCode).toBe(409)
    }
    expect(logger.info).not.toHaveBeenCalled()
  })

  it('保存したレビューの通知を依頼する', async () => {
    await createReview.execute('user-1', 'movie-1', 3.5)

    const saved = reviewRepository.save.mock.calls[0][0]
    expect(notificationQueue.enqueueReviewCreated).toHaveBeenCalledWith(saved.id)
  })

  it('通知の依頼に失敗しても、投稿は成功する', async () => {
    notificationQueue.enqueueReviewCreated.mockRejectedValue(new Error('queue down'))

    await expect(createReview.execute('user-1', 'movie-1', 3.5)).resolves.toBeUndefined()

    expect(logger.error).toHaveBeenCalledTimes(1)
  })
})
