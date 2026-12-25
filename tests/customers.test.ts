/// <reference types="vite/client" />

import { expect, test } from 'vitest'
import { runScenario } from '../src/runner.js'
import { customerScenario } from '../src/customer-scenario.js'
import { provision } from '../src/environment.js'

const docker = import.meta.env.MODE === 'docker'
const startCustomers = (cleanup: AsyncDisposableStack) => provision(cleanup, false, docker)

test.each([true, false])('rollback preserves v2 data, compatible=%s', async compatible => {
  const result = await runScenario(cleanup => provision(cleanup, compatible, docker), customerScenario('v2', compatible, true))
  expect(result.verdict).toBe(compatible ? 'compatible' : 'incompatible')
  expect(result.steps).toHaveLength(8)
  expect(result.steps.slice(0, 7).every(step => step.status === 'passed')).toBe(true)
  expect(result.steps.at(-1)?.observation?.observed).toEqual(compatible
    ? { status: 200, body: { name: 'Rahul' } }
    : { status: 500, body: { code: 'MISSING_NAME' } })
}, 600_000)

for (const writer of ['v1', 'v2'] as const) {
  for (const compatible of [true, false]) {
    test(`writer ${writer}, compatible=${compatible}`, async () => {
      const result = await runScenario(cleanup => provision(cleanup, compatible, docker), customerScenario(writer, compatible))
      const reader = writer === 'v1' ? 'v2' : 'v1'
      expect(result.verdict).toBe(compatible ? 'compatible' : 'incompatible')
      expect(result.steps).toHaveLength(5)
      expect(result.steps[4]).toMatchObject({
        name: `read ${writer} customer`, version: reader, status: compatible ? 'passed' : 'failed',
      })
      if (!compatible) expect(result.steps[4]?.observation?.observed).toEqual({
        status: 500, body: { code: reader === 'v1' ? 'MISSING_NAME' : 'MISSING_DISPLAY_NAME' },
      })
    }, 600_000)
  }
}

test('two independent runs detect the same v2-write/v1-read incompatibility', async () => {
  const urls = new Set<string>()
  async function run() {
    return runScenario(async cleanup => {
      const targets = await startCustomers(cleanup)
      urls.add(targets.v1.url)
      urls.add(targets.v2.url)
      // The same unique key must be writable in both live databases.
      await targets.v1.database.collection<{ _id: string }>('isolation').insertOne({ _id: 'probe' })
      return targets
    }, customerScenario())
  }

  const results = await Promise.all([run(), run()])
  for (const result of results) {
    expect(result.errors).toEqual([])
    expect(result.verdict).toBe('incompatible')
    expect(result.steps.map(step => [step.version, step.name, step.status])).toEqual([
      ['v1', 'create customer', 'passed'],
      ['v1', 'read v1 customer', 'passed'],
      ['v2', 'create customer', 'passed'],
      ['v2', 'read v2 customer', 'passed'],
      ['v1', 'read v2 customer', 'failed'],
    ])
    expect(result.steps.at(-1)?.observation).toEqual({
      expected: { status: 200, body: { name: 'Rahul' } },
      observed: { status: 500, body: { code: 'MISSING_NAME' } },
    })
  }
  expect(urls.size).toBe(4)
  for (const url of urls) {
    await expect(fetch(url, { signal: AbortSignal.timeout(2000) })).rejects.toThrow()
  }
}, 600_000)

test('a startup error after provisioning releases both listeners', async () => {
  const urls: string[] = []
  const result = await runScenario(async cleanup => {
    const targets = await startCustomers(cleanup)
    urls.push(targets.v1.url, targets.v2.url)
    throw new TypeError('Simulated readiness failure')
  }, customerScenario())
  expect(result).toEqual({
    verdict: 'execution-error', steps: [], errors: [{ phase: 'startup', kind: 'TypeError' }],
  })
  expect(urls).toHaveLength(2)
  for (const url of urls) {
    await expect(fetch(url, { signal: AbortSignal.timeout(2000) })).rejects.toThrow()
  }
}, 600_000)
