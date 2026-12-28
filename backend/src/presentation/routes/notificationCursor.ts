import { z } from 'zod'
import { AppError } from '../../domain/shared/AppError.js'
import type { NotificationCursor } from '../../domain/notification/INotificationRepository.js'

const CursorSchema = z.tuple([z.iso.datetime(), z.uuid()])

// クライアントは中身を解釈せず、受け取った文字列をそのまま返すだけでよい
export function encodeCursor({ createdAt, id }: NotificationCursor): string {
  return Buffer.from(JSON.stringify([createdAt.toISOString(), id])).toString('base64url')
}

export function decodeCursor(value: string): NotificationCursor {
  try {
    const [createdAt, id] = CursorSchema.parse(JSON.parse(Buffer.from(value, 'base64url').toString()))
    return { createdAt: new Date(createdAt), id }
  } catch {
    throw new AppError('不正なカーソルです', 400)
  }
}
