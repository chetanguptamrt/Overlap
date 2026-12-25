import { readFile } from 'node:fs/promises'
import { isDeepStrictEqual } from 'node:util'
import { parse } from 'yaml'
import { z } from 'zod'
import type { Step, Version } from './runner.ts'

const label = z.string().trim().min(1).max(120).regex(/^[^\p{C}]+$/u)
const path = z.string().regex(/^\/(?!\/)[^\\\s#]*$/)
const step = z.strictObject({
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
const schema = z.strictObject({
  entry: label,
  versions: z.strictObject({ old: label, new: label }).optional(),
  health: path.default('/health'),
  scenarios: z.array(z.strictObject({
    name: label,
    steps: z.array(step).min(1),
  })).min(1),
})
export type Config = z.infer<typeof schema>
export type Scenario = Config['scenarios'][number]

export async function readConfig(file: string): Promise<Config> {
  const data: unknown = parse(await readFile(file, 'utf8'), { maxAliasCount: 0 })
  const config = schema.parse(data)
  for (const scenario of config.scenarios) {
    const saved = new Set<string>()
    for (const action of scenario.steps) {
      if (action.method === 'GET' && action.body !== undefined) throw new Error('GET body')
      for (const match of action.path.matchAll(reference)) {
        if (!saved.has(String(match[1]))) throw new Error('Unknown response')
      }
      if (action.path.replace(reference, '').includes('${')) throw new Error('Invalid reference')
      if (action.save) {
        if (saved.has(action.save)) throw new Error('Duplicate response')
        saved.add(action.save)
      }
    }
  }
  return config
}

const reference = /\$\{(\w+)\.(\w+)\}/g
const targets: Record<'old' | 'new', Version> = { old: 'v1', new: 'v2' }

export function httpSteps(scenario: Scenario): Step<string>[] {
  const saved = new Map<string, Record<string, unknown>>()
  return scenario.steps.map(action => ({
    version: targets[action.version],
    name: action.method + ' ' + action.path.split('?')[0],
    async check(origin) {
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
  }))
}
