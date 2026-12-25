#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { runConfig } from './external.ts'
import { init } from './init.ts'
import { SetupError } from './config.ts'
import { dashboard } from './dashboard.ts'
import { customerScenario } from './customer-scenario.ts'
import { provision } from './environment.ts'
import { runJobs } from './jobs.ts'
import { runScenario, type RunResult } from './runner.ts'

const usage = `overlap init [--entry server.js] [--health /health] [--config file]
overlap <test|ui|mongo|jobs|rollback> [--config file] [--compatible] [--reverse] [--docker] [--json]`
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
      config: { type: 'string' },
      entry: { type: 'string' },
      health: { type: 'string' },
      compatible: { type: 'boolean', default: false },
      reverse: { type: 'boolean' },
      docker: { type: 'boolean', default: false },
      json: { type: 'boolean', default: false },
      help: { type: 'boolean' },
    },
  })
  if (values.help) return console.log(usage)
  const [kind] = positionals
  if (kind === 'init' && positionals.length === 1) {
    if (values.reverse || values.compatible || values.docker || values.json) throw new Error('Unsupported option')
    const file = values.config ?? 'overlap.config.yml'
    try {
      const { entry, versions } = await init(file, values.entry, values.health)
      console.log('Created', file, 'for', entry)
      console.log(versions ? 'Comparing ' + versions.old + ' with HEAD (committed files only).'
        : 'Using the working directory for both versions. Set versions.old and versions.new to compare Git revisions.')
      console.log('Review the health checks and add a cross-version scenario before running npx overlap test.')
    } catch (error) {
      console.error(error instanceof SetupError ? error.message : 'Check the project folder and entry file.')
      process.exitCode = 2
    }
    return
  }
  if (values.entry !== undefined || values.health !== undefined) throw new Error('Unsupported option')
  if ((values.config && kind !== 'test' && kind !== 'ui') ||
      ((kind === 'test' || kind === 'ui') && (values.reverse || values.compatible))) {
    throw new Error('Unsupported option')
  }
  if (kind === 'ui' && positionals.length === 1) {
    try {
      await dashboard(values.config, values.docker)
    } catch (error) {
      console.error(error instanceof SetupError ? error.message : 'Dashboard startup failed. Check the configuration, entry point and Git revisions.')
      process.exitCode = 2
    }
    return
  }
  if (positionals.length === 1 && kind === 'test') {
    try {
      const run = await runConfig(values.config ?? 'overlap.config.yml', values.docker)
      if (values.json) console.log(JSON.stringify(run))
      else for (const result of run.reports) report(result.scenario, result, false)
      process.exitCode = Math.max(...run.reports.map(result => codes[result.verdict]))
    } catch (error) {
      if (error instanceof SetupError) console.error(error.message)
      report('configuration', {
        verdict: 'execution-error', steps: [], errors: [{ phase: 'startup', kind: 'CheckConfigOrGitRevision' }],
      }, values.json)
    }
    return
  }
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
