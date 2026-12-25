import { parseArgs } from 'node:util'
import { customerScenario } from './customer-scenario.ts'
import { provision } from './environment.ts'
import { runJobs } from './jobs.ts'
import { runScenario, type RunResult } from './runner.ts'

const usage = 'node src/cli.ts <mongo|jobs|rollback> [--compatible] [--reverse] [--docker] [--json]'
const codes = { compatible: 0, incompatible: 1, 'execution-error': 2 }

function report(scenario: string, result: RunResult, json: boolean) {
  process.exitCode = codes[result.verdict]
  if (json) {
    console.log(JSON.stringify({ scenario, ...result }))
    return
  }
  console.log(scenario)
  for (const step of result.steps) {
    console.log(`  ${step.status}  ${step.version}  ${step.name}`)
    if (step.status === 'failed' && step.observation) {
      console.log('    expected', JSON.stringify(step.observation.expected))
      console.log('    observed', JSON.stringify(step.observation.observed))
    }
  }
  for (const error of result.errors) console.log('  error', error.phase, error.kind)
  console.log(result.verdict)
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      compatible: { type: 'boolean', default: false },
      reverse: { type: 'boolean' },
      docker: { type: 'boolean', default: false },
      json: { type: 'boolean', default: false },
      help: { type: 'boolean' },
    },
  })
  if (values.help) return console.log(usage)
  const [kind] = positionals
  if (positionals.length !== 1 || !kind || !['mongo', 'jobs', 'rollback'].includes(kind)
      || (kind === 'rollback' && values.reverse)) {
    throw new Error('Invalid arguments')
  }
  const writer = values.reverse ? 'v1' : 'v2'
  const scenario = [kind, writer, values.compatible ? 'compatible' : 'breaking'].join('/')
  const result = kind === 'jobs'
    ? await runJobs(writer, values.compatible)
    : await runScenario(
        cleanup => provision(cleanup, values.compatible, values.docker),
        customerScenario(writer, values.compatible, kind === 'rollback'),
      )
  report(scenario, result, values.json)
}

try {
  await main()
} catch {
  console.error(usage)
  report('invalid', {
    verdict: 'execution-error', steps: [], errors: [{ phase: 'startup', kind: 'InvalidArguments' }],
  }, process.argv.includes('--json'))
}
