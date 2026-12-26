import { profile } from './business'
import postgres from 'postgres'
import { createHash, createHmac, randomBytes } from 'node:crypto'
import { z } from 'zod'
import type { Plan, Visit } from './model'
const connect = () =>
  postgres(process.env.DATABASE_URL || 'postgres://localhost/disabled', {
    prepare: false,
    max: 6,
    idle_timeout: 10,
    connect_timeout: 5,
    types: {
      timestamp: {
        to: 1184,
        from: [1184, 1114],
        serialize: (x: string) => x,
        parse: (x: string) => new Date(x).toISOString(),
      },
      day: { to: 1082, from: [1082], serialize: (x: string) => x, parse: (x: string) => x },
    },
  })
const globalDb = globalThis as typeof globalThis & { librebarber?: ReturnType<typeof connect> }
export const db = (globalDb.librebarber ??= connect())
export type Tx = postgres.TransactionSql
export class Problem extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message)
  }
}
export function check(x: unknown, msg = 'Access denied.', status = 403): asserts x {
  if (!x) throw new Problem(msg, status)
}
export const invalid = (x: unknown, msg: string) => check(x, msg, 422)
export const digest = (token: string) => createHash('sha256').update(token).digest('hex')
export const randomToken = () => randomBytes(32).toString('base64url')
export const secret = (value: string) => {
  check((process.env.SESSION_SECRET?.length ?? 0) >= 32, 'Server configuration is incomplete.', 503)
  return createHmac('sha256', process.env.SESSION_SECRET!).update(value).digest('base64url')
}
export const local = () =>
  process.env.APP_MODE !== 'production' &&
  !process.env.NETLIFY &&
  ['localhost', '127.0.0.1'].includes(new URL(process.env.DATABASE_URL!).hostname)
export const demo = () => process.env.APP_MODE === 'demo' && local()
export const live = () =>
  process.env.APP_MODE === 'production' && (!process.env.NETLIFY || process.env.CONTEXT === 'production')
export const uuid = z.uuid()
export const string = z.string().trim().min(1).max(500)
export const daySchema = z.iso.date()
export const instant = z.iso.datetime({ offset: true })
export type Input = Record<string, unknown>
export async function rate(t: Tx | typeof db, scope: string, max: number, seconds: number) {
  const [r] =
    await t`insert into uc.limits as l values(${digest(scope)},1,clock_timestamp()+${seconds}*interval '1 second') on conflict(key) do update set hits=case when l.expires<=now() then 1 else l.hits+1 end,expires=case when l.expires<=now() then now()+${seconds}*interval '1 second' else l.expires end returning hits`
  check(r.hits <= max, 'Please wait before trying again.', 429)
}
export async function audit(
  t: Tx,
  actor: string | null,
  action: string,
  booking: string | null = null,
  detail = '',
) {
  await t`insert into audit(actor,action,booking,detail) values(${actor},${action},${booking},${detail})`
}
export async function transaction<T>(fn: (t: Tx) => Promise<T>) {
  return db.begin(async (tx) => {
    const t = tx as unknown as Tx
    await t`set local search_path=uc,pg_catalog`
    await t`set local time zone 'UTC'`
    await t`select pg_advisory_xact_lock(721442)`
    await t`select expire_visits()`
    return fn(t)
  }) as Promise<T>
}
// Catalog needs coverage and public inventory, never visits, holds or chair assignments.
export async function catalogSnapshot<T>(read: (t: Tx, p: Plan) => Promise<T>) {
  return db.begin('isolation level repeatable read read only', async (tx) => {
    const t = tx as unknown as Tx
    await t`set local search_path=uc,pg_catalog`
    return read(t, await loadPlan(t, true))
  }) as Promise<T>
}
export function plan(t: Tx) {
  return loadPlan(t, false)
}
async function loadPlan(t: Tx, catalogOnly: boolean): Promise<Plan> {
  const [
    [shop],
    hours,
    overrides,
    team,
    periods,
    shifts,
    chairs,
    services,
    busy,
    waitlistHolds,
    [time],
  ] = await Promise.all([
    t`select * from shop`,
    t`select * from hours order by dow`,
    catalogOnly ? [] : t`select * from overrides order by day`,
    t`select s.*,array(select service from skills where staff=s.id order by service) skills from staff s order by s.name`,
    t`select * from periods where ends_at>now()-interval '1 day' order by starts_at`,
    catalogOnly ? [] : t`select * from shifts order by dow`,
    catalogOnly ? [] : t`select * from chairs order by id`,
    t`select * from services order by case id when 'regular' then 1 when 'student' then 2 else 3 end`,
    catalogOnly
      ? []
      : t`select id,starts_at,ends_at,blocked_until,barber,chair,kind,service,state,preferred,duration,cleanup,hold_until from bookings where state in ('hold','review','confirmed') and blocked_until>=date_trunc('day',now())-interval '1 day'`,
    catalogOnly
      ? []
      : t`select id,barber,chair,starts_at,blocked_until from waitlist_alerts
        where expires_at>clock_timestamp() and barber is not null and chair is not null and blocked_until is not null`,
    t`select clock_timestamp() as now`,
  ])
  shop.profile = profile(shop.profile)
  const testing = local() && ['demo', 'development'].includes(process.env.APP_MODE || '') && shop.demo
  check(!shop.demo || testing, 'Demo records cannot be served in this environment.', 503)
  shop.reservations =
    shop.reservations && (testing || (live() && process.env.ALLOW_LIVE_RESERVATIONS === 'true'))
  shop.deposits =
    shop.deposits &&
    (testing ||
      (live() && process.env.ALLOW_LIVE_GCASH === 'true' && shop.approved && shop.qr !== 'simulation'))
  return {
    shop,
    hours,
    overrides,
    team,
    periods,
    shifts,
    chairs,
    services,
    busy,
    waitlistHolds,
    now: Date.parse(time.now),
  } as unknown as Plan
}
export function visitQuery(t: Tx) {
  return t`select b.*,s.name as assigned,p.name as preference,a.name as proposal,coalesce(pay.amount,0) credit,pay.verified_at,c.status claim,c.issue,right(c.reference,4) ending,c.submitted_at,x.reason problem,x.resolution,x.refund_status,x.refund_amount,x.refund_updated_at,x.category as case_category from bookings b left join staff s on s.id=b.barber left join staff p on p.id=b.preferred left join staff a on a.id=b.proposed_barber left join payments pay on pay.booking=b.id left join claims c on c.booking=b.id left join cases x on x.booking=b.id`
}
export async function one(t: Tx, id: unknown) {
  const [v] = await t<Visit[]>`${visitQuery(t)} where b.id=${uuid.parse(id)} for update of b`
  check(v, 'Visit unavailable.', 404)
  return v
}
