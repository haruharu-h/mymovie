import { describe, it, expect, jest } from '@jest/globals'
import type { CloudTasksClient } from '@google-cloud/tasks'
import { CloudTasksNotificationQueue } from './CloudTasksNotificationQueue.js'

describe('CloudTasksNotificationQueue', () => {
  it('reviewId を本文にした、認証付きのHTTPタスクを作る', async () => {
    const createTask = jest.fn<(request: unknown) => Promise<unknown>>()
    const queue = new CloudTasksNotificationQueue(
      { createTask } as unknown as CloudTasksClient,
      {
        queuePath: 'projects/p/locations/l/queues/q',
        workerUrl: 'https://backend.example.com/internal/tasks/notify-followers',
        serviceAccountEmail: 'tasks@example.iam.gserviceaccount.com',
        audience: 'https://backend.example.com',
      },
    )

    await queue.enqueueReviewCreated('review-1')

    expect(createTask).toHaveBeenCalledWith({
      parent: 'projects/p/locations/l/queues/q',
      task: {
        httpRequest: {
          httpMethod: 'POST',
          url: 'https://backend.example.com/internal/tasks/notify-followers',
          headers: { 'Content-Type': 'application/json' },
          body: Buffer.from('{"reviewId":"review-1"}').toString('base64'),
          oidcToken: {
            serviceAccountEmail: 'tasks@example.iam.gserviceaccount.com',
            audience: 'https://backend.example.com',
          },
        },
      },
    })
  })
})
