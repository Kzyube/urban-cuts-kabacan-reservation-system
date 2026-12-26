import { defaults, currencyCode, offset, zoneName } from './business'
import type { Business } from './business'
export type Shop = {
  profile: Business
  revision: number
  canUpload?: boolean
  address: string
  facebook: string
  directions: string
  grid: number
  lead: number
  days: number
  hold: number
  review: number
  cutoff: number
  policy: string
  reservations: boolean
  deposits: boolean
  demo: boolean
  approved: boolean
  merchant: string
  merchant_account: string
  qr: string
}
export type Hours = { dow: number; day?: string; opens: number; closes: number; closed: boolean }
export type Service = {
  id: string
  name: string
  chair: string
  price: number
  deposit: number
  duration: number
  cleanup: number
  visible: boolean
  eligibility: string
}
export type Member = {
  id: string
  name: string
  owner: boolean
  active: boolean
  barber: boolean
  skills: string[]
}
export type Period = {
  id: string
  staff: string
  chair: number
  kind: string
  starts_at: string
  ends_at: string
}
export type Shift = { staff: string; dow: number; starts: number; ends: number }
export type Chair = { id: number; kind: string; name: string; active: boolean; busy?: boolean }
export type WaitlistHold = {
  id: string
  barber: string
  chair: number
  starts_at: string
  blocked_until: string
}
export type Visit = {
  change_cutoff?: number
  balance_method?: string
  id: string
  code: string
  customer: string | null
  name: string
  phone: string
  source: string
  service: string
  title: string
  price: number
  deposit: number
  duration: number
  cleanup: number
  kind: string
  preferred: string | null
  barber: string | null
  chair: number
  starts_at: string
  ends_at: string
  blocked_until: string
  state: string
  attendance: string
  checked_in_at?: string | null
  service_started_at?: string | null
  completed_at?: string | null
  no_show_at?: string | null
  no_show_reason?: string
  hold_until: string
  merchant: string
  merchant_account: string
  qr: string
  policy: string
  note: string
  reason: string
  proposed_at: string
  proposed_barber: string
  contacted_at: string
  created_at: string
  assigned: string
  preference: string
  proposal: string
  credit: number
  verified_at?: string
  refund_status?: 'pending' | 'processing' | 'refunded' | 'no-refund' | null
  refund_amount?: number | null
  refund_updated_at?: string | null
  case_category?: string
  claim: string
  issue: string
  ending: string
  submitted_at: string
  problem: string
  resolution: string
  guest_digest: string
  guest_expires: string
  linked: boolean
}
export type Plan = {
  shop: Shop
  hours: Hours[]
  overrides: Hours[]
  team: Member[]
  periods: Period[]
  shifts: Shift[]
  chairs: Chair[]
  services: Service[]
  busy: Visit[]
  waitlistHolds?: WaitlistHold[]
  now: number
}
export type Catalog = Pick<Plan, 'hours' | 'services' | 'team' | 'shop' | 'now'> & {
  reminders?: boolean
  gcash: boolean
  today: string
  role: string
  user: boolean
  profile?: { name: string; phone: string; preference: string }
  uid: string
}
export type Dashboard = Catalog & { regionLocked?: boolean } & Pick<
    Plan,
    'periods' | 'shifts' | 'chairs' | 'overrides'
  > & {
    visits: Visit[]
    events: { at: string; actor: string; action: string; detail: string; code: string }[]
    reportDay?: string
    unresolvedPayments?: number
    floor?: FloorVisit[]
    workload?: { id: string; name: string; capacity: number; reserved: number }[]
    weeklyWorkload?: {
      day: string
      capacity: number
      reserved: number
      barbers: { id: string; name: string; capacity: number; reserved: number }[]
    }[]
    durationEstimates?: { service: string; barber: string; actual_minutes: number; visits: number }[]
    durationTrends?: {
      service: string
      title: string
      barber: string
      visits: number
      planned_minutes: number
      actual_minutes: number
    }[]
    reminderConfigured?: boolean
    reminderLog?: {
      id: string
      title: string
      starts_at: string
      sent_for: string | null
      attempts: number
      last_attempt_at: string | null
      last_error: string
    }[]
    paymentSummary?: {
      verified_count: number
      verified_amount: number
      refunded_count: number
      refunded_amount: number
      scheduled_count: number
      scheduled_balance: number
    }
  }
export type FloorVisit = Pick<
  Visit,
  | 'id'
  | 'name'
  | 'service'
  | 'title'
  | 'starts_at'
  | 'ends_at'
  | 'duration'
  | 'cleanup'
  | 'attendance'
  | 'barber'
  | 'chair'
  | 'source'
  | 'assigned'
  | 'checked_in_at'
  | 'service_started_at'
>
export const minute = 60000
export const dayOf = (value: string | number, zone = zoneName()) =>
  new Date(new Date(value).getTime() + offset(zone) * minute).toISOString().slice(0, 10)
export const midnight = (day: string, zone = zoneName()) =>
  Date.parse(day + 'T00:00:00Z') - offset(zone) * minute
export const addDay = (day: string, n: number) =>
  new Date(Date.parse(day + 'T00:00:00Z') + 86400000 * n).toISOString().slice(0, 10)
export const weekday = (day: string) => new Date(day + 'T00:00:00Z').getUTCDay()
export const money = (n: number, currency = currencyCode()) =>
  (currency === 'PHP' ? '₱' : currency + ' ') +
  (n / 100).toLocaleString('en-PH', { maximumFractionDigits: 2 })
export const clock = (v: string | number, zone = zoneName()) =>
  new Date(v).toLocaleTimeString('en-US', {
    timeZone: zone,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
export const dateLabel = (v: string | number, short = false, zone = zoneName()) =>
  new Date(v).toLocaleDateString('en-US', {
    timeZone: typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? 'UTC' : zone,
    weekday: short ? 'short' : 'long',
    month: short ? 'short' : 'long',
    day: 'numeric',
    ...(!short && { year: 'numeric' }),
  })
export const localField = (v: string | number) =>
  new Date(new Date(v).getTime() + offset() * minute).toISOString().slice(0, 16)
export const hasDirections = (s: Shop) =>
  Boolean(s.directions) || s.address !== 'Studio 04, Sample Plaza (demo)'
export const maps = (s: Shop) =>
  s.directions ||
  'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent([s.address, s.profile.location].join(', '))
export const stateName = (v: Visit) =>
  (
    ({
      request: 'Awaiting approval',
      hold: 'Slot held',
      review: 'Checking payment',
      confirmed: 'Confirmed',
      expired: 'Expired',
      declined: 'Declined',
      cancelled: 'Cancelled',
      'no-show': 'No-show',
      'checked-in': 'Checked in',
      'in-service': 'In service',
      completed: 'Completed',
    }) as Record<string, string>
  )[v.state === 'confirmed' && v.attendance !== 'scheduled' ? v.attendance : v.state]
export function normalizePhone(value: string) {
  const number = value.replace(/[\s-]/g, '').replace(/^09/, '+639')
  return /^\+639\d{9}$/.test(number) || /^\+(?!63)[1-9]\d{7,14}$/.test(number) ? number : ''
}
const utc = (s: string) => new Date(s).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
export function googleCalendar(v: Pick<Visit, 'starts_at' | 'ends_at'>, name: string, address: string) {
  const query = new URLSearchParams({
    action: 'TEMPLATE',
    text: 'Haircut at ' + name,
    dates: utc(v.starts_at) + '/' + utc(v.ends_at),
    location: address,
  })
  return 'https://calendar.google.com/calendar/render?' + query
}
export function calendar(v: Visit, b = defaults, address = '') {
  const escape = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/[\r\n]+/g, ' ')

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Reservation System//Visits//EN',
    'BEGIN:VEVENT',
    'UID:' + v.id + (v.code?.startsWith('UC-') ? '@urban-cuts' : '@librebarber'),
    'DTSTAMP:' + utc(new Date().toISOString()),
    'DTSTART:' + utc(v.starts_at),
    'DTEND:' + utc(v.ends_at),
    'SUMMARY:Haircut at ' + escape(b.name),
    ...(address ? ['LOCATION:' + escape(address)] : []),
    'DESCRIPTION:' + escape(b.inclusion || v.title || 'Haircut'),
    'BEGIN:VALARM',
    'TRIGGER:-PT1H',
    'ACTION:DISPLAY',
    'DESCRIPTION:' + escape(b.name) + ' haircut',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}
