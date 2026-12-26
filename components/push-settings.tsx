'use client'
import { useEffect, useState } from 'react'
import { api, useAction } from './ui'

type Status = { key: string; enabled: boolean }
export function PushSettings() {
  const [status, set] = useState<Status>()
  const action = useAction()
  useEffect(() => {
    if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return
    let active = true
    void navigator.serviceWorker.ready
      .then(async (registration) => {
        const device = await registration.pushManager.getSubscription()
        const state = await api<Status>('push', { command: 'status', endpoint: device?.endpoint })
        if (active) set(state)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])
  if (!status || (!status.key && !status.enabled)) return null
  const toggle = async () => {
    if (!status.enabled && (await Notification.requestPermission()) !== 'granted')
      throw Error('Allow notifications in browser settings to use reminders.')
    const { pushManager } = await navigator.serviceWorker.ready
    const existing = await pushManager.getSubscription()
    if (status.enabled) {
      if (existing) {
        await api('push', { command: 'remove', endpoint: existing.endpoint })
        await existing.unsubscribe()
      }
    } else {
      if (existing) await existing.unsubscribe()
      const subscription = await pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: status.key,
      })
      try {
        await api('push', { command: 'subscribe', subscription })
      } catch (error) {
        await subscription.unsubscribe()
        throw error
      }
    }
    set({ ...status, enabled: !status.enabled })
  }
  return (
    <section className="panel stack smallgap">
      <h2>Visit reminders</h2>
      <p>
        Get a private reminder on this device within an hour of a confirmed visit. It stays on after
        sign-out. Use a personal device.
      </p>
      <button className="btn secondary" disabled={action.busy} onClick={() => action.run(toggle)}>
        {status.enabled ? 'Turn off reminders' : 'Enable reminders'}
      </button>
      {action.feedback}
    </section>
  )
}
