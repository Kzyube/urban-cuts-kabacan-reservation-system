import { db, uuid } from '@/lib/db'
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!uuid.safeParse(id).success) return new Response(null, { status: 404 })
  const [image] = await db`select content from uc.shop_images where id=${id}`
  return image
    ? new Response(new Uint8Array(image.content), {
        headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=3600' },
      })
    : new Response(null, { status: 404 })
}
