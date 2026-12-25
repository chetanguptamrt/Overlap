import { expect, test } from 'vitest'
import { runScenario, type Setup, type Step } from '../src/runner.js'

const setup: Setup<string> = async () => ({ v1: 'old', v2: 'new' })
const step: Step<string> = {
  name: 'check target',
  version: 'v2',
  async check(target) { return { expected: 'new', observed: target } },
}

test('passes only a nonempty sequence of matching observations', async () => {
  expect((await runScenario(setup, [step])).verdict).toBe('compatible')
  expect((await runScenario(setup, [])).verdict).toBe('execution-error')
})

test('stops on mismatch and preserves it when teardown fails', async () => {
  let disposed = false
  const result = await runScenario(async cleanup => {
    cleanup.defer(() => { disposed = true })
    cleanup.defer(() => { throw new Error('cleanup failure') })
    return setup(cleanup)
  }, [{ ...step, version: 'v1' }, step])
  expect(disposed).toBe(true)
  expect(result.verdict).toBe('execution-error')
  expect(result.errors).toEqual([{ phase: 'cleanup', kind: 'Error' }])
  expect(result.steps).toHaveLength(1)
  expect(result.steps[0]?.status).toBe('failed')
})

test('a thrown operation stops execution and excludes raw exception details', async () => {
  const result = await runScenario(setup, [
    { ...step, async check() { throw new Error('private connection details') } },
    step,
  ])
  expect(result).toEqual({
    verdict: 'execution-error',
    steps: [{ name: 'check target', version: 'v2', status: 'error' }],
    errors: [{ phase: 'step', kind: 'Error' }],
  })
})
