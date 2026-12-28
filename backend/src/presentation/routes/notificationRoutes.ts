import type { FastifyInstance, preHandlerHookHandler } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import type { GetNotifications } from '../../application/notification/GetNotifications.js'
import type { MarkNotificationAsRead } from '../../application/notification/MarkNotificationAsRead.js'
import { decodeCursor, encodeCursor } from './notificationCursor.js'

const ListQuerySchema = z.object({
  cursor: z.string().optional(),
})

const NotificationIdParamsSchema = z.object({
  notificationId: z.uuid(),
})

export type NotificationRouteDeps = {
  getNotifications: GetNotifications
  markNotificationAsRead: MarkNotificationAsRead
  authenticate: preHandlerHookHandler
}

export async function notificationRoutes(app: FastifyInstance, deps: NotificationRouteDeps) {
  app.withTypeProvider<ZodTypeProvider>().get(
    '/notifications',
    { preHandler: deps.authenticate, schema: { querystring: ListQuerySchema } },
    async (request, reply) => {
      const { items, nextCursor } = await deps.getNotifications.execute(
        request.userId,
        request.query.cursor ? decodeCursor(request.query.cursor) : null,
      )

      return reply.send({
        notifications: items.map(({ notification, reviewer, movie, score }) => ({
          id: notification.id,
          readAt: notification.readAt,
          createdAt: notification.createdAt,
          reviewer,
          movie,
          score,
        })),
        nextCursor: nextCursor ? encodeCursor(nextCursor) : null,
      })
    },
  )

  app.withTypeProvider<ZodTypeProvider>().patch(
    '/notifications/:notificationId/read',
    { preHandler: deps.authenticate, schema: { params: NotificationIdParamsSchema } },
    async (request, reply) => {
      await deps.markNotificationAsRead.execute(request.userId, request.params.notificationId)

      return reply.status(204).send()
    },
  )
}
