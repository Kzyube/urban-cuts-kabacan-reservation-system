import { addDay, type Catalog } from '@/lib/model'

const key = 'librebarber:choices'
type Choices = { service: string; barber: string; day: string }

export function saveChoices(choices?: Choices) {
  try {
    if (choices)
      sessionStorage.setItem(key, JSON.stringify({ ...choices, expires: Date.now() + 30 * 60000 }))
    else sessionStorage.removeItem(key)
  } catch {
    /* Storage is optional in private browsing. */
  }
}
export function loadChoices(c: Catalog): Choices | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (
      !draft ||
      !Number.isFinite(draft.expires) ||
      draft.expires <= Date.now() ||
      typeof draft.day !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(draft.day) ||
      draft.day < c.today ||
      draft.day >= addDay(c.today, c.shop.days) ||
      !c.services.some((s) => s.id === draft.service) ||
      !(
        draft.barber === '' ||
        c.team.some((m) => m.id === draft.barber && m.skills.includes(draft.service))
      )
    )
      return null
    return { service: draft.service, barber: draft.barber, day: draft.day }
  } catch {
    return null
  }
}
