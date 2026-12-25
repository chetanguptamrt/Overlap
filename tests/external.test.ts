/// <reference types="vite/client" />
import { execFileSync } from 'node:child_process'
import { mkdtemp, writeFile, rm, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { expect, test } from 'vitest'
import { runConfig } from '../src/external.ts'
import { readConfig, validateConfig } from '../src/config.ts'

const docker = import.meta.env.MODE === 'docker'

test('rollback keeps saved IDs and detects a breaking post-restart read', async () => {
  const { reports } = await runConfig('examples/orders/rollback.yml', docker)
  expect(reports.map(report => report.verdict)).toEqual(['compatible', 'incompatible'])
  for (const report of reports) {
    expect(report.steps[2]).toMatchObject({ version: 'v1', status: 'passed', name: 'Rollback to old version' })
  }
  expect(reports[1]?.steps[3]?.observation?.observed).toMatchObject({ status: 500 })
}, 600000)

test.runIf(docker)('checks both worker directions and preserved Redis state without exposing values', async () => {
  const { reports } = await runConfig('examples/orders/worker.yml', docker)
  expect(reports.map(report => report.verdict)).toEqual(['compatible', 'incompatible'])
  expect(reports[0]?.steps).toHaveLength(7)
  expect(reports[1]?.steps[1]?.observation?.observed).toBe('different')
  expect(JSON.stringify(reports)).not.toMatch(/dispatch-result|old-sent|new-sent|rejected/)
}, 600000)

test('rejects Redis checks without a service and new traffic after rollback', () => {
  const request = { version: 'new', method: 'GET', path: '/', expect: { status: 200 } }
  const validate = (steps: unknown[]) => validateConfig({ entry: 'server.js', scenarios: [{ name: 'test', steps }] })
  expect(() => validate([{ redisKey: 'k', equals: 'v' }])).toThrow('redis.worker')
  expect(() => validate([request, { rollback: true }, request])).toThrow('old-version')
  expect(() => validate([request, { rollback: true }])).toThrow('old-version')
})

test('order API shares only the disposable database and masks response values', async () => {
  const { reports } = await runConfig('examples/orders/overlap.config.yml', docker)
  expect(reports.map(report => report.verdict)).toEqual(['compatible', 'incompatible'])
  expect(reports[1]?.steps[1]?.observation?.observed).toEqual({ status: 500, mismatches: [] })
  expect(JSON.stringify(reports)).not.toContain('notebook')
}, 600000)

test('resolves actual commits without changing the working tree', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'overlap-git-'))
  const file = join(cwd, 'overlap.config.yml')
  const script = join(cwd, 'api.mjs')
  const git = (...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
  try {
    git('init', '-q')
    for (const version of ['first', 'second']) {
      await writeFile(script, `import http from 'node:http'
        http.createServer((req,res) => res.end(JSON.stringify({version:'${version}'})))
          .listen(Number(process.env.PORT),process.env.HOST)`)
      git('add', 'api.mjs')
      git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid',
          '-c', 'commit.gpgSign=false', 'commit', '-qm', version)
    }
    await writeFile(script, 'local changes')
    await writeFile(file, `entry: api.mjs
versions: { old: HEAD~1, new: HEAD }
scenarios:
  - name: Compare revisions
    steps:
      - { version: old, method: GET, path: /, expect: { status: 200, body: { version: first } } }
      - { version: new, method: GET, path: /, expect: { status: 200, body: { version: first } } }`)
    const run = await runConfig(file, docker)
    expect(run.revisions).toEqual({ old: git('rev-parse', 'HEAD~1'), new: git('rev-parse', 'HEAD') })
    expect(run.reports[0]?.steps.map(step => step.status)).toEqual(['passed', 'failed'])
    expect(run.reports[0]?.steps[1]?.observation?.observed).toEqual({ status: 200, mismatches: ['version'] })
    expect(await readFile(script, 'utf8')).toBe('local changes')
    await writeFile(file, 'entry: api.mjs\nscenarios: []')
    await expect(readConfig(file)).rejects.toThrow()
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
}, 600000)
