import sharp from 'sharp'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { db } from '@/lib/db'
import { readBusiness } from '@/lib/read-business'

export async function GET(_req: Request, ctx: { params: Promise<{ size: string }> }) {
  const { size } = await ctx.params
  if (!['180', '192', '512', 'mask'].includes(size)) return new Response(null, { status: 404 })
  const width = size === 'mask' ? 512 : Number(size)
  const shop = await readBusiness()
  const logo = shop.logo
    ? (await db`select content from uc.shop_images where kind='logo' and id=${shop.logo}`)[0]?.content
    : null
  const art =
    logo ||
    Buffer.from(
      (await readFile(join(process.cwd(), 'app/icon.svg'), 'utf8'))
        .replace('#2448ed', shop.primary)
        .replace('#d9ff43', shop.accent),
    )
  const side = Math.round(width * (size === 'mask' ? 0.56 : 0.86))
  const image = await sharp(art, logo ? {} : { density: 640 })
    .resize(side, side, { fit: 'contain', background: '#00000000' })
    .png()
    .toBuffer()
  const png = await sharp({ create: { width, height: width, channels: 3, background: shop.primary } })
    .composite([{ input: image }])
    .png()
    .toBuffer()
  return new Response(new Uint8Array(png), {
    headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=3600' },
  })
}
