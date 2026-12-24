import { AsyncLocalStorage } from 'node:async_hooks'
import type { IUnitOfWork } from '../../domain/shared/IUnitOfWork.js'
import type { DbExecutor, DbProvider } from './DbProvider.js'

export class DrizzleUnitOfWork implements IUnitOfWork, DbProvider {
  private readonly storage = new AsyncLocalStorage<DbExecutor>()

  constructor(private readonly db: DbExecutor) {}

  current(): DbExecutor {
    return this.storage.getStore() ?? this.db
  }

  async run<T>(work: () => Promise<T>): Promise<T> {
    // ネストした場合は外側のトランザクションに参加する（セーブポイントは作らない）
    if (this.storage.getStore()) return work()

    return this.db.transaction((tx) => this.storage.run(tx, work))
  }
}
