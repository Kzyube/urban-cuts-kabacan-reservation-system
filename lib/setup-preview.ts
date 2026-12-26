import { randomUUID } from 'node:crypto'
import { check, secret, transaction, type Input } from './db'
import { ownerOnly } from './admin'
import { addDay, dayOf, type Plan } from './model'
import { slots } from './schedule'
import { create } from './reservations'

export function firstOpening(p: Plan, id: string) {
  const service = p.services.find((s) => s.visible && s.id === id)
  if (!service) return
  const today = dayOf(p.now, p.shop.profile.zone)
  for (let day = 0; day < p.shop.days; day++) {
    const [time] = slots(p, service, addDay(today, day), null, false, undefined, undefined, 1)
    if (time) return time
  }
}
// Sign the owner's configuration, not customer or live occupancy data.
export function setupStamp(p: Plan, uid: string) {
  const rows = [p.hours, p.overrides, p.team, p.shifts, p.periods, p.chairs, p.services].map((group) =>
    group.map((row) => JSON.stringify(row)).sort(),
  )
  return secret(JSON.stringify(['setup-preview-v1', uid, p.shop.revision, ...rows]))
}
class Rehearsed extends Error {
  constructor(readonly result: { time: string; name: string; proof: string }) {
    super('Roll back practice request')
  }
}
export async function practice(b: Input, uid: string | null) {
  try {
    await transaction(async (t) => {
      const p = await ownerOnly(t, uid)
      const service = p.services.find((s) => s.id === b.service && s.visible)
      check(service, 'Choose a visible service first.', 422)
      const time = firstOpening(p, service.id)
      check(time, 'No opening for this service. Check hours, barber skills, shifts and chairs.', 409)
      const { currency, zone } = p.shop.profile
      // Run the normal request insert, including its database constraints, then roll back
      // the whole transaction. No practice row, rate counter, guest link or email survives.
      await create(
        t,
        { ...p, shop: { ...p.shop, reservations: true } },
        {
          ...service,
          service: service.id,
          time,
          currency,
          zone,
          mode: 'request',
          barber: '',
          key: randomUUID(),
          name: 'Setup practice',
          phone: '09000000000',
        },
        { uid: null },
        false,
      )
      throw new Rehearsed({ time, name: service.name, proof: setupStamp(p, uid!) })
    })
  } catch (error) {
    if (error instanceof Rehearsed) return error.result
    throw error
  }
  throw Error('Incomplete practice run')
}
