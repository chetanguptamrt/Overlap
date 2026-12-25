/// <reference types="vite/client" />
import { spawnSync } from 'node:child_process'
import { expect, test } from 'vitest'

for (const json of [false, true]) {
  for (const [fixture, verdict, code] of [
    ['--compatible', 'compatible', 0],
    ['', 'incompatible', 1],
    ['--invalid', 'execution-error', 2],
  ] as const) {
    test(`CLI ${verdict}, json=${json}`, () => {
      const args = ['src/cli.ts', 'mongo']
      if (fixture) args.push(fixture)
      if (json) args.push('--json')
      if (import.meta.env.MODE === 'docker') args.push('--docker')
      const result = spawnSync(process.execPath, args, { encoding: 'utf8', timeout: 550000 })
      expect(result.status, result.stderr).toBe(code)
      if (json) {
        const report = JSON.parse(result.stdout)
        expect(report.verdict).toBe(verdict)
        expect(report.steps).toHaveLength(code === 2 ? 0 : 5)
        if (code === 1) expect(report.steps[4].observation.observed.body.code).toBe('MISSING_NAME')
      } else {
        expect(result.stdout.trim().split('\n').at(-1)).toBe(verdict)
        if (code === 1) expect(result.stdout).toContain('MISSING_NAME')
      }
    }, 600000)
  }
}
