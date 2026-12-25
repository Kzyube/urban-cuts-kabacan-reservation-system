import sharp from 'sharp'
import { z } from 'zod'
import { transaction, audit, check, Problem, type Input } from './db'
import { ownerOnly } from './admin'
export async function shopImage(b: Input, uid: string | null) {
  const kind = z.enum(['logo', 'hero']).parse(b.kind)
  await transaction((t) => ownerOnly(t, uid))
  let image: Buffer | undefined
  if (b.image !== null) {
    const source = z
      .string()
      .max(2800000)
      .regex(/^data:image\/(jpeg|png|webp);base64,/)
      .parse(b.image)
    try {
      const input = sharp(Buffer.from(source.split(',')[1], 'base64'), { limitInputPixels: 16000000 })
      const meta = await input.metadata()
      if (!['jpeg', 'webp', 'png'].includes(meta.format)) throw Error()
      const size = kind === 'logo' ? 320 : 1600
      image = await input
        .rotate()
        .resize(size, size, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 85 })
        .toBuffer()
    } catch {
      throw new Problem('Choose a valid PNG, JPEG or WebP up to 16 megapixels.', 422)
    }
  }
  return transaction(async (t) => {
    const { shop } = await ownerOnly(t, uid)
    check(shop.revision === b.revision, 'Shop settings changed. Reload before uploading.', 409)
    const id = image ? crypto.randomUUID() : ''
    if (image)
      await t`insert into shop_images(kind,id,content) values(${kind},${id},${image})
     on conflict(kind) do update set id=excluded.id,content=excluded.content`
    else await t`delete from shop_images where kind=${kind}`
    await t`update shop set profile=profile || ${t.json({ [kind]: id })}::jsonb, revision=revision+1`
    await audit(t, uid, kind + (image ? ' uploaded' : ' removed'))
    return { id }
  })
}
