import { execFile, spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, statSync } from 'node:fs'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve, relative, isAbsolute } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { promisify } from 'node:util'
import { httpSteps, readConfig, SetupError } from './config.ts'
import { Redis } from 'ioredis'
import { availablePort, startMongo, startService } from './infrastructure.ts'
import { runScenario } from './runner.ts'

const execute = promisify(execFile)

async function snapshot(root: string, ref: string, cleanup: AsyncDisposableStack) {
  const directory = await mkdtemp(join(tmpdir(), 'overlap-ref-'))
  cleanup.defer(() => rm(directory, { recursive: true, maxRetries: 4 }))
  const cwd = join(directory, 'app')
  await mkdir(cwd)
  const options = {
    cwd: root,
    env: { ...process.env, GIT_INDEX_FILE: join(directory, 'index') },
    timeout: 30000,
  }
  const { stdout } = await execute('git', ['rev-parse', '--verify', '--end-of-options', ref + '^{commit}'], options)
    .catch(() => { throw new SetupError('Check versions.old and versions.new. Both Git revisions must exist locally.') })
  const commit = stdout.trim()
  await execute('git', ['read-tree', commit], options)
  await execute('git', ['checkout-index', '--all', '--prefix=' + cwd.replaceAll('\\', '/') + '/'], options)
  if (existsSync(join(cwd, 'package-lock.json'))) {
    const npm = process.platform === 'win32' ? 'cmd.exe' : 'npm'
    const args = process.platform === 'win32' ? ['/d', '/c', 'npm.cmd'] : []
    await execute(npm, [...args, 'ci', '--ignore-scripts', '--no-audit', '--no-fund'], {
      cwd, timeout: 120000, windowsHide: true,
    })
  }
  return { cwd, commit }
}

async function launch(cwd: string, entry: string, health: string, services: Record<string, string>,
                      version: 'old' | 'new', cleanup: AsyncDisposableStack) {
  const script = resolve(cwd, entry)
  const port = await availablePort()
  const origin = 'http://127.0.0.1:' + port
  const child = spawn(process.execPath, [script], {
    cwd, stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true,
    env: {
      PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, NODE_ENV: 'test',
      HOST: '127.0.0.1', PORT: String(port), ...services, OVERLAP_VERSION: version,
    },
  })
  let failure = 'ProcessExited'
  child.stderr.on('data', (chunk: Buffer) => {
    const code = chunk.toString().match(/\b(EADDRINUSE|ECONNREFUSED|ERR_MODULE_NOT_FOUND|MongoServerSelectionError)\b/)
    if (code?.[1]) failure = code[1]
  })
  const closed = once(child, 'close')
  cleanup.defer(async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL')
    await closed
  })
  await once(child, 'spawn')
  const deadline = Date.now() + 30000
  while (Date.now() < deadline && child.exitCode === null && child.signalCode === null) {
    const response = await fetch(origin + health, {
      signal: AbortSignal.timeout(750), redirect: 'manual',
    }).catch(() => undefined)
    await response?.body?.cancel()
    if (response?.ok) return origin
    await delay(100)
  }
  const reason = child.exitCode === null && child.signalCode === null ? 'ReadinessTimeout' : failure
  throw new DOMException('Application readiness failed', version + reason)
}

export async function runConfig(file: string, docker: boolean) {
  const root = dirname(resolve(file))
  const config = await readConfig(file)
  await using checkout = new AsyncDisposableStack()
  const versions = config.versions
  const old = versions ? await snapshot(root, versions.old, checkout) : { cwd: root, commit: 'local' }
  const next = versions ? await snapshot(root, versions.new, checkout) : { cwd: root, commit: 'local' }
  for (const target of [old, next]) {
    const script = resolve(target.cwd, config.entry)
    const local = relative(target.cwd, script)
    if (local.startsWith('..') || isAbsolute(local) || !statSync(script, { throwIfNoEntry: false })?.isFile()) {
      throw new SetupError('Check entry. Both versions need the same runnable file inside the project.')
    }
  }
  const reports = []
  for (const scenario of config.scenarios) {
    const result = await runScenario(async cleanup => {
      const uri = await startMongo(cleanup, docker).catch(() => {
        throw new DOMException('Database startup failed', 'MongoStartupError')
      })
      const services: Record<string, string> = { MONGODB_URI: uri + '/overlap' }
      let redis: Redis | undefined
      if (scenario.redis) {
        const port = await startService(cleanup, 'redis')
        services.REDIS_URL = 'redis://127.0.0.1:' + port
        services.OVERLAP_WORKER = scenario.redis.worker
        const client = new Redis(services.REDIS_URL, {
          lazyConnect: true, retryStrategy: () => null, commandTimeout: 2000, connectTimeout: 5000,
        })
        cleanup.defer(() => client.disconnect())
        await client.connect()
        redis = client
      }
      async function observe(key: string, expected: string, timeout: number) {
        if (!redis) throw new SetupError('Redis was not configured.')
        const deadline = Date.now() + timeout
        while (true) {
          const value = await redis.get(key)
          if (value === expected) return 'matched'
          if (Date.now() >= deadline) return value === null ? 'missing' : 'different'
          await delay(50)
        }
      }
      const applications = new AsyncDisposableStack()
      cleanup.use(applications)
      const v1 = { origin: await launch(old.cwd, config.entry, config.health, services, 'old', applications), rollback, observe }
      const v2 = { origin: await launch(next.cwd, config.entry, config.health, services, 'new', applications), rollback, observe }
      async function rollback() {
        await applications.disposeAsync()
        if (scenario.redis) services.OVERLAP_WORKER = 'old'
        v1.origin = await launch(old.cwd, config.entry, config.health, services, 'old', cleanup)
      }
      return { v1, v2 }
    }, httpSteps(scenario))
    reports.push({ scenario: scenario.name, ...result })
  }
  return { revisions: { old: old.commit, new: next.commit }, reports }
}
