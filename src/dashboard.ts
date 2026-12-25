import express from 'express'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { runConfig } from './external.ts'
import { packageRoot } from './infrastructure.ts'

export async function dashboard(config: string | undefined, docker: boolean) {
  const file = config ?? (existsSync('overlap.config.yml')
    ? 'overlap.config.yml' : join(packageRoot, 'examples/orders/overlap.config.yml'))
  const app = express()
  let current = await runConfig(file, docker)
  let running = false
  let origin = ''
  app.use((req, res, next) => {
    if ('http://' + req.headers.host !== origin) return res.sendStatus(403)
    res.set('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; base-uri 'none'")
    res.set('Cache-Control', 'no-store')
    next()
  })
  app.get('/report', (_, res) => res.json(current))
  app.post('/run', async (req, res) => {
    if (req.headers.origin !== origin) return res.sendStatus(403)
    if (running) return res.sendStatus(409)
    running = true
    try {
      current = await runConfig(file, docker)
      res.json(current)
    } catch {
      res.sendStatus(500)
    } finally {
      running = false
    }
  })
  app.use(express.static(join(packageRoot, 'ui')))
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Dashboard startup failed')
  origin = 'http://127.0.0.1:' + address.port
  console.log('Overlap dashboard', origin)
}
