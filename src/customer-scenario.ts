import { ObjectId } from 'mongodb'
import type { Step, Version } from './runner.ts'
import type { CustomerTarget } from './environment.ts'

const records = {
  v1: { name: 'Asha' },
  v2: { displayName: 'Rahul' },
}

export function customerScenario(writer: Version = 'v2', compatible = false, rollback = false): Step<CustomerTarget>[] {
  const ids = new Map<Version, string>()

  function write(version: Version): Step<CustomerTarget> {
    return {
      name: 'create customer',
      version,
      async check({ url, database }) {
        const data = records[version]
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(data),
          signal: AbortSignal.timeout(5000),
        })
        if (response.status !== 201) throw new Error('Customer creation failed')
        const result: unknown = await response.json()
        if (!result || typeof result !== 'object' || !('id' in result) ||
            typeof result.id !== 'string' || !ObjectId.isValid(result.id)) {
          throw new Error('Expected a customer ID')
        }
        if ([...ids.values()].includes(result.id)) throw new Error('Duplicate customer ID')
        ids.set(version, result.id)
        const stored = await database.collection('customers').findOne(
          { _id: new ObjectId(result.id) }, { projection: { _id: 0 } },
        )
        const expected = compatible && version === 'v2' ? { ...data, name: 'Rahul' } : data
        return { expected, observed: stored }
      },
    }
  }

  function read(version: Version, writer: Version, expectedBody: object): Step<CustomerTarget> {
    return {
      name: `read ${writer} customer`,
      version,
      async check({ url }) {
        const id = ids.get(writer)
        if (!id) throw new Error('Missing write step')
        const response = await fetch(`${url}/${id}`, { signal: AbortSignal.timeout(5000) })
        const body: unknown = await response.json()
        return {
          expected: { status: 200, body: expectedBody },
          observed: { status: response.status, body },
        }
      },
    }
  }

  const controls = [
    write('v1'),
    read('v1', 'v1', records.v1),
    write('v2'),
    read('v2', 'v2', records.v2),
  ]
  if (rollback) return [
    ...controls,
    {
      name: 'restart v1 and verify preserved v2 write',
      version: 'v1',
      async check(target) {
        await target.rollback()
        const id = ids.get('v2')
        if (!id) throw new Error('Missing v2 write')
        const saved = await target.database.collection('customers').findOne({ _id: new ObjectId(id) })
        return { expected: 'Rahul', observed: saved?.displayName }
      },
    },
    read('v1', 'v1', records.v1),
    write('v1'),
    read('v1', 'v2', { name: 'Rahul' }),
  ]
  const crossRead = writer === 'v2'
    ? read('v1', 'v2', { name: 'Rahul' })
    : read('v2', 'v1', { displayName: 'Asha' })
  return [...controls, crossRead]
}
