import { execFile, spawn, spawnSync } from 'node:child_process'
import { promisify } from 'node:util'
import { randomInt, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { globSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { existsSync } from 'node:fs'

const sourceRoot = fileURLToPath(new URL('../', import.meta.url))
export const packageRoot = existsSync(join(sourceRoot, 'compose.yaml')) ? sourceRoot : join(sourceRoot, '..')

async function probePort(port: number) {
  await using probe = createServer()
  probe.listen(port, '127.0.0.1')
  await once(probe, 'listening')
  const address = probe.address()
  if (!address || typeof address === 'string') throw new Error('Expected a TCP port')
  return address.port
}

export async function availablePort() {
  // Keep subprocess listeners outside the usual ephemeral range used by outgoing readiness probes.
  for (let attempt = 0; attempt < 10; attempt++) {
    try {
      return await probePort(randomInt(12000, 32000))
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'EADDRINUSE')) throw error
    }
  }
  return probePort(0)
}

async function startNative(binary: string, cleanup: AsyncDisposableStack) {
  const directory = await mkdtemp(join(tmpdir(), 'overlap-'))
  cleanup.defer(() => rm(directory, { recursive: true, maxRetries: 3 }))
  const port = await availablePort()
  const mongo = spawn(binary, [
    '--dbpath', directory, '--bind_ip', '127.0.0.1', '--port', String(port),
    '--wiredTigerCacheSizeGB', '0.25',
  ], { windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'] })
  const exited = once(mongo, 'close')
  cleanup.defer(async () => {
    if (mongo.exitCode === null) mongo.kill()
    await exited
  })

  // Confirm our own process bound the port before connecting.
  const lines = createInterface({ input: mongo.stdout })
  const ready = new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('mongod startup timed out')), 30000)
    lines.on('line', line => {
      if (line.includes('Waiting for connections')) {
        clearTimeout(timer)
        resolve()
      }
    })
    lines.on('close', () => {
      clearTimeout(timer)
      reject(new Error('mongod stopped before accepting connections'))
    })
  })
  await Promise.race([ready, exited.then(() => { throw new Error('mongod exited') })])
  return `mongodb://127.0.0.1:${port}`
}

function mongoBinary() {
  if (process.env.MONGOD_BINARY) return process.env.MONGOD_BINARY
  if (process.platform === 'win32' && process.env.ProgramFiles) {
    const root = join(process.env.ProgramFiles, 'MongoDB', 'Server')
    const versions = globSync('*/bin/mongod.exe', { cwd: root })
    versions.sort((a, b) => b.localeCompare(a, 'en', { numeric: true }))
    if (versions[0]) return join(root, versions[0])
  }
  return 'mongod'
}

function dockerCommand(): [string, ...string[]] {
  if (process.platform === 'win32' && !process.env.DOCKER_HOST && !process.env.DOCKER_CONTEXT) {
    const distros = spawnSync('wsl.exe', ['--list', '--quiet'], {
      encoding: 'utf16le', timeout: 10000,
    })
    if (distros.status === 0 && distros.stdout.split(/\s+/).includes('OverlapDocker')) {
      return ['wsl.exe', '-d', 'OverlapDocker', '--', 'docker']
    }
  }
  return ['docker']
}

export async function startMongo(cleanup: AsyncDisposableStack, docker: boolean) {
  if (!docker) return startNative(mongoBinary(), cleanup)
  const port = await startService(cleanup, 'mongo')
  return `mongodb://127.0.0.1:${port}`
}

export async function startService(cleanup: AsyncDisposableStack, service: 'mongo' | 'redis') {
  const [command, ...prefix] = dockerCommand()
  const execute = promisify(execFile)
  const engine = await execute(command, [...prefix, 'info', '--format', '{{.OSType}}'], {
    encoding: 'utf8', timeout: 15000,
  })
  if (engine.stdout.trim() !== 'linux') throw new Error('The MongoDB fixture requires Linux containers')
  const project = `overlap-${randomUUID()}`
  const cwd = packageRoot
  async function compose(...args: string[]) {
    const { stdout } = await execute(command, [...prefix, 'compose', '-f', 'compose.yaml', '-p', project, ...args], {
      encoding: 'utf8', timeout: 240000, cwd,
    })
    return stdout.trim()
  }
  console.error('Compose project:', project)
  cleanup.defer(async () => { await compose('down', '--volumes') })
  await compose('up', '-d', '--wait', '--wait-timeout', '90', service)
  const address = await compose('port', service, service === 'mongo' ? '27017' : '6379')
  if (!/^127\.0\.0\.1:\d+$/.test(address)) throw new Error('Expected a loopback port')
  return Number(address.split(':')[1])
}
