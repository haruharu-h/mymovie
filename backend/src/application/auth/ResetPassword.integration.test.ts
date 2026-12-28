import { describe, it, expect, beforeAll, afterAll, afterEach, jest } from '@jest/globals'
import { randomUUID } from 'crypto'
import { startTestDb, stopTestDb, truncateAll, TestDb } from '../../../jest/integration/testDb.js'
import { ResetPassword } from './ResetPassword.js'
import { JwtService } from '../shared/JwtService.js'
import { DrizzleUnitOfWork } from '../../infrastructure/db/DrizzleUnitOfWork.js'
import { DrizzleIdentityRepository } from '../../infrastructure/repository/DrizzleIdentityRepository.js'
import { DrizzleSessionRepository } from '../../infrastructure/repository/DrizzleSessionRepository.js'
import { DrizzleVerificationTokenRepository } from '../../infrastructure/repository/DrizzleVerificationTokenRepository.js'
import { DrizzleAuditLogRepository } from '../../infrastructure/repository/DrizzleAuditLogRepository.js'
import { users, identities, sessions, verificationTokens, auditLogs } from '../../infrastructure/db/schema.js'

describe('ResetPassword（トランザクション）', () => {
  let testDb: TestDb

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-secret'
    testDb = await startTestDb()
  }, 60_000)

  afterEach(async () => {
    await truncateAll(testDb.db)
  })

  afterAll(async () => {
    await stopTestDb(testDb)
  })

  it('セッション削除に失敗したら、パスワードもトークンも変更前のまま', async () => {
    const jwtService = new JwtService()
    const userId = randomUUID()
    const inOneHour = new Date(Date.now() + 60 * 60 * 1000)
    await testDb.db.insert(users).values({ id: userId, name: 'Alice', createdAt: new Date() })
    await testDb.db.insert(identities).values({
      id: randomUUID(), userId, provider: 'email', providerId: 'test@example.com',
      passwordHash: 'old-hash', createdAt: new Date(),
    })
    await testDb.db.insert(sessions).values({
      id: randomUUID(), userId, refreshTokenHash: 'refresh-hash', expiresAt: inOneHour, createdAt: new Date(),
    })
    await testDb.db.insert(verificationTokens).values({
      id: randomUUID(), userId, purpose: 'password_reset', tokenHash: jwtService.hashToken('raw-token'),
      expiresAt: inOneHour, consumedAt: null, createdAt: new Date(),
    })

    const unitOfWork = new DrizzleUnitOfWork(testDb.db)
    const sessionRepository = new DrizzleSessionRepository(unitOfWork)
    // 最後の書き込みを失敗させ、先に実行した2つが取り消されることを確かめる
    jest.spyOn(sessionRepository, 'deleteAllByUserId').mockRejectedValue(new Error('session delete failed'))
    const resetPassword = new ResetPassword(
      new DrizzleIdentityRepository(unitOfWork),
      sessionRepository,
      new DrizzleVerificationTokenRepository(unitOfWork),
      new DrizzleAuditLogRepository(unitOfWork),
      jwtService,
      unitOfWork,
    )

    await expect(
      resetPassword.execute('raw-token', 'new-password123', { ipAddress: '127.0.0.1', userAgent: 'jest' }),
    ).rejects.toThrow('session delete failed')

    const [identity] = await testDb.db.select().from(identities)
    expect(identity.passwordHash).toBe('old-hash')
    const [token] = await testDb.db.select().from(verificationTokens)
    expect(token.consumedAt).toBeNull()
    expect(await testDb.db.select().from(sessions)).toHaveLength(1)
    const logs = await testDb.db.select().from(auditLogs)
    expect(logs.map((log) => log.result)).toEqual(['failure'])
  })
})
