import { readFile } from 'node:fs/promises'
import { isDeepStrictEqual } from 'node:util'
import { parse } from 'yaml'
import { z } from 'zod'
import type { Step, Version } from './runner.ts'

const label = z.string().trim().min(1).max(120).regex(/^[^\p{C}]+$/u)
const path = z.string().regex(/^\/(?!\/)[^\\\s#]*$/)
const httpStep = z.strictObject({
  version: z.enum(['old', 'new']),
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']),
  path,
  body: z.json().optional(),
  save: z.string().regex(/^[a-zA-Z]\w*$/).optional(),
  expect: z.strictObject({
    status: z.number().int().min(200).max(599),
    body: z.record(z.string(), z.json()).optional(),
  }),
})
const step = z.union([
  httpStep,
  z.strictObject({ rollback: z.literal(true) }),
  z.strictObject({ redisKey: label, equals: z.string(), timeoutMs: z.number().int().min(100).max(30000).default(5000) }),
])
const schema = z.strictObject({
  entry: label,
  versions: z.strictObject({ old: label, new: label }).optional(),
  health: path.default('/health'),
  scenarios: z.array(z.strictObject({
    name: label,
    redis: z.strictObject({ worker: z.enum(['old', 'new']) }).optional(),
    steps: z.array(step).min(1),
  })).min(1),
})
export type Config = z.infer<typeof schema>
export type Scenario = Config['scenarios'][number]

export class SetupError extends Error {}

export async function readConfig(file: string): Promise<Config> {
  const source = await readFile(file, 'utf8').catch(() => {
    throw new SetupError('Cannot read configuration. Run overlap init or specify --config.')
  })
  let data: unknown
  try {
    data = parse(source, { maxAliasCount: 0 })
  } catch {
    throw new SetupError('Invalid YAML. Check indentation, quoting and duplicate keys.')
  }
  return validateConfig(data)
}

export function validateConfig(data: unknown): Config {
  const result = schema.safeParse(data)
  if (!result.success) {
    const issue = result.error.issues[0]
    const location = issue?.path.join('.') || 'configuration root'
    throw new SetupError(`Check ${location} against the scenario format (${issue?.code}).`)
  }
  const config = result.data
  for (const scenario of config.scenarios) {
    const saved = new Set<string>()
    let rolledBack = false
    let newRequest = false
    for (const action of scenario.steps) {
      if ('rollback' in action) {
        const later = scenario.steps.slice(scenario.steps.indexOf(action) + 1)
        if (rolledBack || !newRequest || !later.some(item => 'version' in item && item.version === 'old')) {
          throw new SetupError('Place one rollback between a new-version request and an old-version check.')
        }
        rolledBack = true
        continue
      }
      if ('redisKey' in action) {
        if (!scenario.redis) throw new SetupError('Set redis.worker to old or new before checking Redis.')
        continue
      }
      if (action.version === 'new') {
        if (rolledBack) throw new SetupError('Only old-version requests can follow rollback.')
        newRequest = true
      }
      if (action.method === 'GET' && action.body !== undefined) throw new SetupError('Remove the body from GET steps.')
      for (const match of action.path.matchAll(reference)) {
        if (!saved.has(String(match[1]))) throw new SetupError('Save a response before referencing it in a path.')
      }
      if (action.path.replace(reference, '').includes('${')) throw new SetupError('Use ${response.field} in paths.')
      if (action.save) {
        if (saved.has(action.save)) throw new SetupError('Use a distinct save name for each response.')
        saved.add(action.save)
      }
    }
  }
  return config
}

const reference = /\$\{(\w+)\.(\w+)\}/g
const targets: Record<'old' | 'new', Version> = { old: 'v1', new: 'v2' }

export type AppTarget = {
  origin: string
  rollback(): Promise<void>
  observe(key: string, expected: string, timeout: number): Promise<string>
}

export function httpSteps(scenario: Scenario): Step<AppTarget>[] {
  const saved = new Map<string, Record<string, unknown>>()
  let rolledBack = false
  return scenario.steps.map((action): Step<AppTarget> => {
    if ('rollback' in action) {
      rolledBack = true
      return {
        version: 'v1', name: 'Rollback to old version',
        async check(target) {
          await target.rollback()
          return { expected: 'ready', observed: 'ready' }
        },
      }
    }
    if ('redisKey' in action) {
      return {
        version: rolledBack || scenario.redis?.worker === 'old' ? 'v1' : 'v2',
        name: 'Redis side effect',
        async check(target) {
          const observed = await target.observe(action.redisKey, action.equals, action.timeoutMs)
          return { expected: 'matched', observed }
        },
      }
    }
    return {
      version: targets[action.version],
      name: action.method + ' ' + action.path.split('?')[0],
      async check({ origin }) {
        const route = action.path.replace(reference, (_, key: string, field: string) => {
          const value = saved.get(key)?.[field]
          if (typeof value !== 'string' && typeof value !== 'number') throw new Error('Missing field')
          return encodeURIComponent(value)
        })
        const url = new URL(route, origin)
        if (url.origin !== origin) throw new Error('Unexpected origin')
        const response = await fetch(url, {
          method: action.method, redirect: 'manual', signal: AbortSignal.timeout(5000),
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(action.body),
        })
        const fields = Object.keys(action.expect.body ?? {})
        const mismatches: string[] = []
        if (response.status === action.expect.status && (action.save || fields.length)) {
          const data: unknown = await response.json()
          const record = z.record(z.string(), z.unknown()).parse(data)
          if (action.save) saved.set(action.save, record)
          for (const field of fields) {
            if (!isDeepStrictEqual(record[field], action.expect.body?.[field])) mismatches.push(field)
          }
        } else {
          await response.body?.cancel()
        }
        // Only field names and HTTP statuses enter the report.
        return {
          expected: { status: action.expect.status, mismatches: [] },
          observed: { status: response.status, mismatches },
        }
      },
    }
  })
}
