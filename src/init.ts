import { spawnSync } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { statSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { stringify } from 'yaml'
import { z } from 'zod'
import { SetupError, validateConfig } from './config.ts'

const manifest = z.object({
  scripts: z.object({ start: z.string().optional() }).optional(),
  main: z.string().optional(),
})

async function detectEntry(root: string, explicit?: string) {
  let pkg
  try {
    pkg = manifest.parse(JSON.parse(await readFile(join(root, 'package.json'), 'utf8')))
  } catch {
    throw new SetupError('Run overlap init in a Node.js project with a valid package.json.')
  }
  const start = pkg.scripts?.start?.match(/^\s*node\s+(?:"([^"]+)"|'([^']+)'|([^\s;&|]+))/)
  const common = ['server', 'index', 'app'].flatMap(name =>
    ['js', 'mjs', 'cjs', 'ts'].flatMap(ext => [name + '.' + ext, 'src/' + name + '.' + ext]))
  const candidates = explicit !== undefined ? [explicit] : [start?.[1], start?.[2], start?.[3], pkg.main, ...common]
  for (const candidate of candidates) {
    if (!candidate) continue
    const path = resolve(root, candidate)
    const local = relative(root, path)
    if (local.startsWith('..') || isAbsolute(local)) continue
    if (statSync(path, { throwIfNoEntry: false })?.isFile()) return local.replaceAll('\\', '/')
  }
  throw new SetupError('Could not find a Node server. Specify a runnable file with --entry src/server.js.')
}

function detectVersions(root: string, entry: string) {
  function git(...args: string[]) {
    const result = spawnSync('git', args, { cwd: root, encoding: 'utf8', timeout: 5000 })
    return result.status === 0 ? result.stdout.trim() : undefined
  }
  if (git('rev-parse', '--show-prefix') !== '') return
  const branches = git('branch', '--format=%(refname:short)')?.split('\n') ?? []
  const head = git('rev-parse', '--verify', 'HEAD')
  if (!head || !git('ls-tree', 'HEAD', '--', entry)) return
  for (const ref of [...branches.filter(name => name === 'main' || name === 'master'), 'HEAD~1']) {
    const commit = git('rev-parse', '--verify', ref)
    if (commit && commit !== head && git('ls-tree', ref, '--', entry)) {
      return { old: ref, new: 'HEAD' }
    }
  }
}

export async function init(file: string, explicit?: string, health = '/health') {
  const root = dirname(resolve(file))
  const entry = await detectEntry(root, explicit)
  const versions = detectVersions(root, entry)
  const config = validateConfig({
    entry, versions, health,
    scenarios: [{
      name: 'Both versions respond to the health check',
      steps: ['old', 'new'].map(version => ({
        version, method: 'GET', path: health, expect: { status: 200 },
      })),
    }],
  })
  const header = '# Startup smoke check. Add a write on one version and read its saved ID on the other.\n'
  try {
    await writeFile(file, header + stringify(config), { flag: 'wx' })
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'EEXIST') {
      throw new SetupError('Configuration already exists. Edit it or choose another --config file.')
    }
    throw new SetupError('Cannot write the configuration. Check the destination folder and permissions.')
  }
  return { entry, versions }
}
