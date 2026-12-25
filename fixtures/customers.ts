import express from 'express'
import { ObjectId, type Db } from 'mongodb'

export function customerApp(database: Db, version: 'v1' | 'v2', compatible = false) {
  const app = express()
  const customers = database.collection('customers')
  const field = version === 'v1' ? 'name' : 'displayName'

  app.use(express.json())
  app.post('/customers', async (request, response) => {
    const value: unknown = request.body?.[field]
    if (typeof value !== 'string') {
      response.sendStatus(400)
      return
    }

    const document = compatible && version === 'v2'
      ? { name: value, displayName: value }
      : { [field]: value }
    const { insertedId } = await customers.insertOne(document)
    response.status(201).json({ id: insertedId })
  })

  app.get('/customers/:id', async (request, response) => {
    const { id } = request.params
    const customer = ObjectId.isValid(id)
      ? await customers.findOne({ _id: new ObjectId(id) })
      : null
    if (!customer) {
      response.sendStatus(404)
      return
    }

    // Each version deliberately understands only its own stored shape.
    const value: unknown = customer[field] ?? (compatible && version === 'v2' ? customer.name : undefined)
    if (typeof value !== 'string') {
      const code = version === 'v1' ? 'MISSING_NAME' : 'MISSING_DISPLAY_NAME'
      response.status(500).json({ code })
      return
    }
    response.json({ [field]: value })
  })

  return app
}
