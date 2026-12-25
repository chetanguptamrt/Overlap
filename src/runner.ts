import { isDeepStrictEqual } from 'node:util'

export type Version = 'v1' | 'v2'
export type Setup<T> = (cleanup: AsyncDisposableStack) => Promise<Record<Version, T>>

type Observation = { expected: unknown; observed: unknown }
export type Step<T> = {
  name: string
  version: Version
  check(target: T): Promise<Observation>
}

type Verdict = 'compatible' | 'incompatible' | 'execution-error'
type StepResult = {
  name: string
  version: Version
  status: 'passed' | 'failed' | 'error'
  observation?: Observation
}

export type RunResult = {
  verdict: Verdict
  steps: StepResult[]
  errors: { phase: 'startup' | 'step' | 'cleanup'; kind: string }[]
}

// Only report error categories. Driver messages can contain connection details.
function errorKind(error: unknown): string {
  return error instanceof Error ? error.name : 'UnknownError'
}

export async function runScenario<T>(setup: Setup<T>, steps: readonly Step<T>[]): Promise<RunResult> {
  const cleanup = new AsyncDisposableStack()
  const result: RunResult = { verdict: 'compatible', steps: [], errors: [] }
  try {
    if (!steps.length) throw new RangeError('A scenario requires at least one step')
    const targets = await setup(cleanup)
    for (const { name, version, check } of steps) {
      const step: StepResult = { name, version, status: 'error' }
      result.steps.push(step)
      const observation = await check(targets[version])
      step.observation = observation
      if (!isDeepStrictEqual(observation.expected, observation.observed)) {
        step.status = 'failed'
        result.verdict = 'incompatible'
        break
      }
      step.status = 'passed'
    }
  } catch (error) {
    result.verdict = 'execution-error'
    result.errors.push({ phase: result.steps.length ? 'step' : 'startup', kind: errorKind(error) })
  } finally {
    try {
      await cleanup.disposeAsync()
    } catch (error) {
      result.verdict = 'execution-error'
      result.errors.push({ phase: 'cleanup', kind: errorKind(error) })
    }
  }
  return result
}
