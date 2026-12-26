'use client'
import { useState } from 'react'
import type { Shop } from '@/lib/model'
import { api, useAction } from './ui'
export function ShopImages({ shop, refresh }: { shop: Shop; refresh?: () => Promise<void> }) {
  const [pending, set] = useState<{ kind: string; data: string }>()
  const a = useAction()
  function save(kind: string, image: string | null) {
    void a.run(async () => {
      await api('shop-image', { kind, image, revision: shop.revision })
      if (refresh) {
        set(undefined)
        await refresh()
      } else location.reload()
    })
  }
  return (
    <details className="panel setup" open={refresh ? true : undefined}>
      <summary>Logo and homepage photo</summary>
      <p>
        Public images only. Choose a PNG, JPEG or WebP up to 2 MB. Save your profile before replacing an
        image.
      </p>
      <div className="fields">
        {(['logo', 'hero'] as const).map((kind) => {
          const src =
            pending?.kind === kind
              ? pending.data
              : shop.profile[kind]
                ? '/shop-image/' + shop.profile[kind]
                : ''
          return (
            <div className="stack" key={kind}>
              <label>
                {kind === 'logo' ? 'Business logo' : 'Cover photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={a.busy || Boolean(pending && pending.kind !== kind)}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    set(undefined)
                    if (!file) return
                    if (file.size > 2097152) {
                      a.fail('Choose an image under 2 MB.')
                      return
                    }
                    e.target.value = ''
                    const reader = new FileReader()
                    reader.onerror = () => a.fail('The image could not be read. Choose another file.')
                    reader.onload = () => set({ kind, data: String(reader.result) })
                    reader.readAsDataURL(file)
                  }}
                />
              </label>
              {src && (
                <img
                  src={src}
                  alt={kind + ' preview'}
                  style={{ width: '100%', height: 140, objectFit: 'contain' }}
                />
              )}
              {pending?.kind === kind ? (
                <>
                  <button className="btn" disabled={a.busy} onClick={() => save(kind, pending.data)}>
                    Publish {kind === 'hero' ? 'cover photo' : 'logo'}
                  </button>
                  <button className="link" disabled={a.busy} onClick={() => set(undefined)}>
                    Discard preview
                  </button>
                </>
              ) : (
                shop.profile[kind] && (
                  <button className="btn secondary" disabled={a.busy} onClick={() => save(kind, null)}>
                    Remove {kind}
                  </button>
                )
              )}
            </div>
          )
        })}
      </div>
      {a.feedback}
    </details>
  )
}
