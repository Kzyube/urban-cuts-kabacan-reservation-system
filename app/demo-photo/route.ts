import { local } from '@/lib/db'
import sharp from 'sharp'
import { join } from 'node:path'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  if (
    !process.env.DATABASE_URL ||
    !local() ||
    !['demo', 'development'].includes(process.env.APP_MODE || '')
  )
    return new Response(null, { status: 404 })

  const width = new URL(request.url).searchParams.get('width') === '640' ? 640 : 1254
  const file = await sharp(join(process.cwd(), 'assets', 'editorial', 'hero.webp'))
    .resize({ width, withoutEnlargement: true })
    .webp()
    .toBuffer()
  return new Response(new Uint8Array(file), {
    headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private,max-age=3600' },
  })
}
