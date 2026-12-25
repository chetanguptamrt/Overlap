/// <reference types="vite/client" />
import { test, expect } from 'vitest'
import { runJobs } from '../src/jobs.js'

const dockerTest = test.runIf(import.meta.env.MODE === 'docker')
for (const producer of ['v1', 'v2'] as const) {
  for (const compatible of [true, false]) {
    dockerTest(`job producer ${producer}, compatible=${compatible}`, async () => {
      const result = await runJobs(producer, compatible)
      expect(result.verdict).toBe(compatible ? 'compatible' : 'incompatible')
      expect(result.steps[0]?.version).toBe(producer === 'v1' ? 'v2' : 'v1')
      expect(result.steps[0]?.observation?.observed).toEqual(compatible
        ? { state: 'completed', effects: ['Hello Asha'] }
        : { state: 'failed', effects: [] })
    }, 300000)
  }
}
dockerTest('lost observation connection is an execution error', async () => {
  const result = await runJobs('v1', true, true)
  expect(result.verdict).toBe('execution-error')
  expect(result.errors[0]?.phase).toBe('step')
}, 300000)
