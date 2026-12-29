import type { CloudTasksClient } from '@google-cloud/tasks'
import type { INotificationQueue } from '../../domain/notification/INotificationQueue.js'

type CloudTasksQueueOptions = {
  // projects/{project}/locations/{location}/queues/{queue}
  queuePath: string
  workerUrl: string
  serviceAccountEmail: string
  // ワーカー側の検証（authenticateCloudTasks）と同じ値にする
  audience: string
}

export class CloudTasksNotificationQueue implements INotificationQueue {
  constructor(
    private readonly client: Pick<CloudTasksClient, 'createTask'>,
    private readonly options: CloudTasksQueueOptions,
  ) {}

  async enqueueReviewCreated(reviewId: string): Promise<void> {
    const { queuePath, workerUrl, serviceAccountEmail, audience } = this.options

    await this.client.createTask({
      parent: queuePath,
      task: {
        httpRequest: {
          httpMethod: 'POST',
          url: workerUrl,
          headers: { 'Content-Type': 'application/json' },
          // APIの仕様でbodyはbase64
          body: Buffer.from(JSON.stringify({ reviewId })).toString('base64'),
          oidcToken: { serviceAccountEmail, audience },
        },
      },
    })
  }
}
