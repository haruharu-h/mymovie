import type { FastifyInstance, preHandlerHookHandler } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import type { NotifyFollowers } from '../../application/notification/NotifyFollowers.js'

export const NOTIFY_FOLLOWERS_TASK_PATH = '/internal/tasks/notify-followers'

const NotifyFollowersTaskSchema = z.object({
  reviewId: z.uuid(),
})

export type NotificationTaskRouteDeps = {
  notifyFollowers: NotifyFollowers
  authenticateCloudTasks: preHandlerHookHandler
}

// Cloud Tasksが呼ぶURL。2xxを返すと完了、それ以外はやり直される
export async function notificationTaskRoutes(app: FastifyInstance, deps: NotificationTaskRouteDeps) {
  app.withTypeProvider<ZodTypeProvider>().post(
    NOTIFY_FOLLOWERS_TASK_PATH,
    { preHandler: deps.authenticateCloudTasks, schema: { body: NotifyFollowersTaskSchema } },
    async (request, reply) => {
      await deps.notifyFollowers.execute(request.body.reviewId)

      return reply.status(204).send()
    },
  )
}
