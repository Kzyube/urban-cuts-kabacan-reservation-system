import { local } from '@/lib/db'
import sharp from 'sharp'
import { join } from 'node:path'
export const dynamic = 'force-dynamic'
export async function GET() {
  if (
    !process.env.DATABASE_URL ||
    !local() ||
    !['demo', 'development'].includes(process.env.APP_MODE || '')
  )
    return new Response(null, { status: 404 })
  const file = await sharp(join(process.cwd(), 'urban-cuts-hero.png'))
    .resize(1254)
    .webp({ quality: 88 })
    .toBuffer()
  return new Response(new Uint8Array(file), {
    headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private,max-age=3600' },
  })
}
