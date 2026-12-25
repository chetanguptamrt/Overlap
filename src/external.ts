import { execFile, spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve, relative, isAbsolute } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { promisify } from 'node:util'
import { httpSteps, readConfig } from './config.ts'
import { availablePort, startMongo } from './infrastructure.ts'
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

async function launch(cwd: string, entry: string, health: string, uri: string,
                      version: 'old' | 'new', cleanup: AsyncDisposableStack) {
  const script = resolve(cwd, entry)
  const local = relative(cwd, script)
  if (local.startsWith('..') || isAbsolute(local) || !existsSync(script)) throw new Error('Invalid entry')
  const port = await availablePort()
  const origin = 'http://127.0.0.1:' + port
  const child = spawn(process.execPath, [script], {
    cwd, stdio: 'ignore', windowsHide: true,
    env: {
      PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, NODE_ENV: 'test',
      HOST: '127.0.0.1', PORT: String(port), MONGODB_URI: uri + '/overlap', OVERLAP_VERSION: version,
    },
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
  const reason = child.exitCode === null && child.signalCode === null ? 'ReadinessTimeout' : 'ProcessExited'
  throw new DOMException('Application readiness failed', version + reason)
}

export async function runConfig(file: string, docker: boolean) {
  const root = dirname(resolve(file))
  const config = await readConfig(file)
  await using checkout = new AsyncDisposableStack()
  const versions = config.versions
  const old = versions ? await snapshot(root, versions.old, checkout) : { cwd: root, commit: 'local' }
  const next = versions ? await snapshot(root, versions.new, checkout) : { cwd: root, commit: 'local' }
  const reports = []
  for (const scenario of config.scenarios) {
    const result = await runScenario(async cleanup => {
      const uri = await startMongo(cleanup, docker).catch(() => {
        throw new DOMException('Database startup failed', 'MongoStartupError')
      })
      const v1 = await launch(old.cwd, config.entry, config.health, uri, 'old', cleanup)
      const v2 = await launch(next.cwd, config.entry, config.health, uri, 'new', cleanup)
      return { v1, v2 }
    }, httpSteps(scenario))
    reports.push({ scenario: scenario.name, ...result })
  }
  return { revisions: { old: old.commit, new: next.commit }, reports }
}
