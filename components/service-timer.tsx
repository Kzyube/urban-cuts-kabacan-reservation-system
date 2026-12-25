'use client'
import { useEffect, useState } from 'react'

export function ServiceTimer({ started, planned }: { started?: string | null; planned: number }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  if (!started || !Number.isFinite(Date.parse(started)))
    return <span className="caption">Start time not recorded</span>
  const seconds = Math.max(0, Math.floor((now - Date.parse(started)) / 1000))
  const over = seconds > planned * 60
  return (
    <span className={over ? 'danger tabular-nums' : 'caption tabular-nums'}>
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')} elapsed
      {over ? ' · Over planned time' : ''}
    </span>
  )
}
