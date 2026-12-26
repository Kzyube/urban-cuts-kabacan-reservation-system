'use client'
import { useEffect } from 'react'
export function AppRuntime() {
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !window.isSecureContext) return
    void navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .catch(() => {})
  }, [])
  return null
}
