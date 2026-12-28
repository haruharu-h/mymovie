import { describe, it, expect } from '@jest/globals'
import { decodeCursor, encodeCursor } from './notificationCursor.js'
import { AppError } from '../../domain/shared/AppError.js'

describe('notificationCursor', () => {
  it('文字列にして戻すと、同じ値になる', () => {
    const cursor = { createdAt: new Date('2026-12-28T06:00:00.123Z'), id: '3f1c2b7e-9a4d-4c1e-8f2a-1b2c3d4e5f60' }

    expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor)
  })

  it('壊れた文字列は AppError(400)', () => {
    expect(() => decodeCursor('broken')).toThrow(AppError)
  })
})
