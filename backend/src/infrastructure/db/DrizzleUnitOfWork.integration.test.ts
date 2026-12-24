import { describe, it, expect, beforeAll, afterAll, afterEach } from '@jest/globals'
import { startTestDb, stopTestDb, truncateAll, TestDb } from '../../../jest/integration/testDb.js'
import { DrizzleUnitOfWork } from './DrizzleUnitOfWork.js'
import { DrizzleUserRepository } from '../repository/DrizzleUserRepository.js'
import { User } from '../../domain/user/User.js'

describe('DrizzleUnitOfWork', () => {
  let testDb: TestDb
  let unitOfWork: DrizzleUnitOfWork
  let repository: DrizzleUserRepository

  const user = new User('11111111-1111-1111-1111-111111111111', '山田太郎', 'yamada@example.com', null, null, null, new Date())

  beforeAll(async () => {
    testDb = await startTestDb()
    unitOfWork = new DrizzleUnitOfWork(testDb.db)
    repository = new DrizzleUserRepository(unitOfWork)
  }, 60_000)

  afterEach(async () => {
    await truncateAll(testDb.db)
  })

  afterAll(async () => {
    await stopTestDb(testDb)
  })

  it('成功した場合は書き込みが確定する', async () => {
    await unitOfWork.run(() => repository.save(user))

    expect(await repository.findById(user.id)).toEqual(user)
  })

  it('途中で失敗した場合は書き込みが取り消される', async () => {
    await expect(unitOfWork.run(async () => {
      await repository.save(user)
      throw new Error('boom')
    })).rejects.toThrow('boom')

    expect(await repository.findById(user.id)).toBeNull()
  })

  it('ネストした場合は外側の失敗で内側の書き込みも取り消される', async () => {
    await expect(unitOfWork.run(async () => {
      await unitOfWork.run(() => repository.save(user))
      throw new Error('boom')
    })).rejects.toThrow('boom')

    expect(await repository.findById(user.id)).toBeNull()
  })
})
