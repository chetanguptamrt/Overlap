import express from 'express'
import { MongoClient, ObjectId } from 'mongodb'

const client = await MongoClient.connect(process.env.MONGODB_URI)
const orders = client.db().collection('orders')
const legacy = process.env.OVERLAP_VERSION === 'old'
const app = express()
app.use(express.json())
app.get('/health', (_, res) => res.sendStatus(200))
if (process.env.REDIS_URL) {
  const { Queue, Worker } = await import('bullmq')
  const connection = { host: '127.0.0.1', port: Number(new URL(process.env.REDIS_URL).port) }
  const queue = new Queue('dispatch', { connection })
  if (process.env.OVERLAP_WORKER === process.env.OVERLAP_VERSION) {
    const redis = await queue.backend.client
    const worker = new Worker('dispatch', async job => {
      const count = legacy ? job.data.quantity : job.data.units ?? job.data.quantity
      const result = count === 2 ? process.env.OVERLAP_VERSION + '-sent' : 'rejected'
      await redis.set('dispatch-result', result)
    }, { connection })
    await worker.waitUntilReady()
  }
  app.post('/dispatch', async (_, res) => {
    await queue.add('ship', legacy ? { quantity: 2 } : { units: 2 })
    res.sendStatus(202)
  })
}
app.post('/orders', async (req, res) => {
  const { item, quantity } = req.body
  if (typeof item !== 'string' || !Number.isInteger(quantity) || quantity < 1) {
    return res.sendStatus(400)
  }
  const document = legacy ? { item, quantity } : { item, units: quantity }
  const { insertedId } = await orders.insertOne(document)
  res.status(201).json({ id: insertedId })
})
app.get('/orders/:id', async (req, res) => {
  const order = await orders.findOne({ _id: new ObjectId(req.params.id) })
  if (!order) return res.sendStatus(404)
  const quantity = legacy ? order.quantity : order.units ?? order.quantity
  if (!Number.isInteger(quantity)) return res.sendStatus(500)
  res.json({ item: order.item, quantity })
})
app.listen(Number(process.env.PORT), process.env.HOST)
