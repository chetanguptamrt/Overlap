import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test, expect } from 'vitest'
import { readConfig } from '../src/config.ts'

test('init discovers revisions and protects existing files', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'overlap-init-'))
  const file = join(cwd, 'overlap.config.yml')
  const cli = (...args: string[]) => spawnSync(process.execPath, [resolve('src/cli.ts'), ...args], {
    cwd, encoding: 'utf8', timeout: 15000,
  })
  const git = (...args: string[]) => execFileSync('git', args, { cwd })
  try {
    expect(cli('init').stderr).toContain('package.json')
    await writeFile(join(cwd, 'package.json'), JSON.stringify({ scripts: { start: 'node api.mjs' } }))
    await writeFile(join(cwd, 'api.mjs'), 'export default 1')
    expect(cli('init', '--health', '/ready').status).toBe(0)
    expect(await readConfig(file)).toMatchObject({ entry: 'api.mjs', health: '/ready' })
    const original = await readFile(file, 'utf8')
    expect(cli('init').status).toBe(2)
    expect(await readFile(file, 'utf8')).toBe(original)
    git('init', '-q', '-b', 'main')
    for (const revision of ['base', 'next']) {
      if (revision === 'next') git('switch', '-qc', 'feature')
      await writeFile(join(cwd, 'api.mjs'), 'export default "' + revision + '"')
      git('add', 'api.mjs')
      git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid',
          '-c', 'commit.gpgSign=false', 'commit', '-qm', revision)
    }
    const other = join(cwd, 'git.yml')
    expect(cli('init', '--config', other).status).toBe(0)
    expect((await readConfig(other)).versions).toEqual({ old: 'main', new: 'HEAD' })
    await writeFile(other, 'entry: api.mjs\nscenarios: []')
    const invalid = cli('test', '--config', other, '--json')
    expect(invalid.status).toBe(2)
    expect(invalid.stderr).toContain('scenarios')
    expect(JSON.parse(invalid.stdout).verdict).toBe('execution-error')
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
}, 90000)
