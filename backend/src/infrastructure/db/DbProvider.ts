import type { DbClient } from './client.js'

// 通常の接続とトランザクション(tx)の両方が満たす型
export type DbExecutor = Pick<DbClient, 'select' | 'insert' | 'update' | 'delete' | 'query' | 'transaction'>

export type DbProvider = {
  current(): DbExecutor
}
