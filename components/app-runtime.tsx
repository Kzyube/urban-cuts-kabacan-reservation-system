'use client'
import { useEffect, useState } from 'react'
export function AppRuntime() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null)
  const [offline, setOffline] = useState(false)
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine)
    update()
    window.addEventListener('offline', update)
    window.addEventListener('online', update)
    return () => {
      window.removeEventListener('offline', update)
      window.removeEventListener('online', update)
    }
  }, [])
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !window.isSecureContext) return
    const stop = new AbortController()
    const options = { signal: stop.signal }
    void navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((reg) => {
        if (stop.signal.aborted) return
        const check = () => {
          if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting)
        }
        const observe = () => {
          reg.installing?.addEventListener('statechange', check, options)
          check()
        }
        reg.addEventListener('updatefound', observe, options)
        observe()
        let last = Date.now()
        const update = () => {
          if (
            document.visibilityState === 'visible' &&
            navigator.onLine &&
            Date.now() - last > 3600000
          ) {
            last = Date.now()
            void reg.update().catch(() => {})
          }
        }
        document.addEventListener('visibilitychange', update, options)
        const timer = setInterval(update, 3600000)
        stop.signal.addEventListener('abort', () => clearInterval(timer))
      })
      .catch(() => {})
    return () => stop.abort()
  }, [])
  if (waiting && !offline)
    return (
      <div className="connection-note" role="status">
        Update available. Finish any changes before reloading.{' '}
        <button
          className="link"
          onClick={() => {
            if (waiting.state === 'activated' || waiting.state === 'redundant') {
              location.reload()
              return
            }
            navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), {
              once: true,
            })
            waiting.postMessage('activate-update')
          }}
        >
          Reload now
        </button>{' '}
        <button className="link" onClick={() => setWaiting(null)}>
          Later
        </button>
      </div>
    )
  return offline ? (
    <div role="status" className="connection-note">
      Offline · Check your connection before booking. Times may have changed.
    </div>
  ) : null
}
