import { once } from 'node:events'
import { MongoClient, type Db } from 'mongodb'
import { customerApp } from '../fixtures/customers.ts'
import type { Version } from './runner.ts'
import { startMongo } from './infrastructure.ts'

export type CustomerTarget = { url: string; database: Db; rollback(): Promise<void> }

export async function provision(cleanup: AsyncDisposableStack, compatible: boolean, docker: boolean) {
  const uri = await startMongo(cleanup, docker)
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000, socketTimeoutMS: 15000 })
  cleanup.defer(() => client.close())
  await client.connect()
  const database = client.db('overlap')
  await database.command({ ping: 1 })

  async function serve(version: Version) {
    const server = customerApp(database, version, compatible).listen(0, '127.0.0.1')
    async function stop() {
      if (server.listening) await server[Symbol.asyncDispose]()
    }
    cleanup.defer(stop)
    await once(server, 'listening', { signal: AbortSignal.timeout(5000) })
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('Expected a TCP port')
    return { url: `http://127.0.0.1:${address.port}/customers`, database, stop, rollback }
  }
  const v1 = await serve('v1')
  const v2 = await serve('v2')
  async function rollback(): Promise<void> {
    await v2.stop()
    await v1.stop()
    Object.assign(v1, await serve('v1'))
  }
  return { v1, v2 }
}
