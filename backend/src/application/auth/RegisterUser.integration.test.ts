import { describe, it, expect, beforeAll, afterAll, afterEach, jest } from '@jest/globals'
import { startTestDb, stopTestDb, truncateAll, TestDb } from '../../../jest/integration/testDb.js'
import { RegisterUser } from './RegisterUser.js'
import { JwtService } from '../shared/JwtService.js'
import { DrizzleUnitOfWork } from '../../infrastructure/db/DrizzleUnitOfWork.js'
import { DrizzleIdentityRepository } from '../../infrastructure/repository/DrizzleIdentityRepository.js'
import { DrizzleUserRepository } from '../../infrastructure/repository/DrizzleUserRepository.js'
import { DrizzleSessionRepository } from '../../infrastructure/repository/DrizzleSessionRepository.js'
import { DrizzleAuditLogRepository } from '../../infrastructure/repository/DrizzleAuditLogRepository.js'
import { users, auditLogs } from '../../infrastructure/db/schema.js'

describe('RegisterUser（トランザクション）', () => {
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

  it('Identity の保存に失敗したら User も残らず、失敗の監査ログは残る', async () => {
    const unitOfWork = new DrizzleUnitOfWork(testDb.db)
    const identityRepository = new DrizzleIdentityRepository(unitOfWork)
    jest.spyOn(identityRepository, 'save').mockRejectedValue(new Error('identity save failed'))
    const registerUser = new RegisterUser(
      identityRepository,
      new DrizzleUserRepository(unitOfWork),
      new DrizzleSessionRepository(unitOfWork),
      new DrizzleAuditLogRepository(unitOfWork),
      new JwtService(),
      unitOfWork,
    )

    await expect(
      registerUser.execute('test@example.com', 'password123', 'Alice', { ipAddress: '127.0.0.1', userAgent: 'jest' }),
    ).rejects.toThrow('identity save failed')

    expect(await testDb.db.select().from(users)).toHaveLength(0)
    const logs = await testDb.db.select().from(auditLogs)
    expect(logs.map((log) => log.result)).toEqual(['failure'])
  })
})
