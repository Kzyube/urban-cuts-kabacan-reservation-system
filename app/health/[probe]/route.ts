import { db, demo, live } from '@/lib/db'

export const dynamic = 'force-dynamic'
const status = (code: number) =>
  new Response(null, { status: code, headers: { 'Cache-Control': 'no-store' } })

export async function GET(_request: Request, context: { params: Promise<{ probe: string }> }) {
  const { probe } = await context.params
  if (probe === 'live') return status(204)
  if (probe !== 'ready') return status(404)
  try {
    if (
      !process.env.DATABASE_URL ||
      !process.env.APP_ORIGIN ||
      (process.env.SESSION_SECRET?.length ?? 0) < 32
    )
      return status(503)
    if (
      live() &&
      !(
        process.env.SUPABASE_URL &&
        process.env.SUPABASE_ANON_KEY &&
        process.env.SUPABASE_SERVICE_ROLE_KEY
      )
    )
      return status(503)
    const [shop] = await db.begin('read only', async (tx) => {
      await tx`set local statement_timeout='2s'`
      return tx`select demo, current_user='urban_runtime' as restricted from uc.shop where id=1 and profile is not null`
    })
    if (!shop || (live() && (!shop.restricted || shop.demo)) || (demo() && !shop.demo))
      return status(503)
    return status(204)
  } catch {
    return status(503)
  }
}
