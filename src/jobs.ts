import { Queue, Worker } from 'bullmq'
import { setTimeout as delay } from 'node:timers/promises'
import { startService } from './infrastructure.ts'
import { runScenario, type Version } from './runner.ts'

export async function runJobs(producer: Version, compatible: boolean, disconnect = false) {
  const consumer = producer === 'v1' ? 'v2' : 'v1'
  const field = { v1: 'name', v2: 'displayName' }
  const payload = compatible ? { name: 'Asha', displayName: 'Asha' } : { [field[producer]]: 'Asha' }

  return runScenario(async cleanup => {
    const port = await startService(cleanup, 'redis')
    const connection = { host: '127.0.0.1', port, connectTimeout: 5000, retryStrategy: () => null }
    const queue = new Queue('greet', { connection })
    cleanup.defer(() => queue.close())
    let unhealthy = false
    queue.on('error', () => { unhealthy = true })
    const redis = await queue.backend.client
    const job = await queue.add('greet', payload, { attempts: 1 })
    const worker = new Worker<Record<string, unknown>>('greet', async task => {
      const name = task.data[field[consumer]]
      if (typeof name !== 'string') throw new Error('MISSING_JOB_FIELD')
      await redis.hset('greetings', { [crypto.randomUUID()]: 'Hello ' + name })
    }, { connection, concurrency: 1 })
    cleanup.defer(() => worker.close(true))
    worker.on('error', () => { unhealthy = true })

    async function observe() {
      if (disconnect) await queue.close()
      const deadline = Date.now() + 10000
      while (Date.now() < deadline) {
        if (unhealthy) throw new Error('Worker connection failed')
        const state = await job.getState()
        if (state === 'completed' || state === 'failed') {
          if (state === 'failed') {
            if (!job.id) throw new Error('Missing job ID')
            const failed = await queue.getJob(job.id)
            if (failed?.failedReason !== 'MISSING_JOB_FIELD') throw new Error('Unexpected worker failure')
          }
          const effects = Object.values(await redis.hgetall('greetings'))
          return { state, effects }
        }
        await delay(50)
      }
      throw new Error('Job observation timed out')
    }
    return { v1: observe, v2: observe }
  }, [{
    version: consumer,
    name: 'consume ' + producer + ' greeting',
    async check(observe) {
      return { expected: { state: 'completed', effects: ['Hello Asha'] }, observed: await observe() }
    },
  }])
}
