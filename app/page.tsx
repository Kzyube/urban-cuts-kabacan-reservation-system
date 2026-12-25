import { catalogSnapshot } from '@/lib/db'
import { publicInfo } from '@/lib/reservations'
import { Home } from '@/components/home'
import type { Catalog } from '@/lib/model'
export const dynamic = 'force-dynamic'
export default async function Page() {
  let catalog
  try {
    if (process.env.DATABASE_URL) catalog = await catalogSnapshot(async (_, p) => publicInfo(p))
  } catch {}
  return <Home initial={catalog as Catalog | undefined} />
}
