'use client'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { DownloadSimple } from '@phosphor-icons/react/dist/ssr/DownloadSimple'
import { useBusiness } from './business-context'

type InstallEvent = Event & { prompt: () => Promise<{ outcome: string }> }
const InstallContext = createContext<null | (() => void)>(null)
export function InstallButton() {
  const install = useContext(InstallContext)
  return install ? (
    <button className="install-action" type="button" onClick={install}>
      <DownloadSimple size={20} aria-hidden />
      Install app
    </button>
  ) : null
}
export function InstallProvider({ children }: { children: ReactNode }) {
  const shop = useBusiness()
  const [available, setAvailable] = useState(false)
  const pending = useRef<InstallEvent | null>(null)
  const ref = useRef<HTMLDialogElement>(null)
  const [help, showHelp] = useState(false)
  useEffect(() => {
    if (help) ref.current?.showModal()
  }, [help])
  const [apple, setApple] = useState(false)
  useEffect(() => {
    const mode = matchMedia('(display-mode: standalone)')
    const check = () =>
      setAvailable(
        window.isSecureContext &&
          'serviceWorker' in navigator &&
          !mode.matches &&
          !(navigator as Navigator & { standalone?: boolean }).standalone,
      )
    check()
    setApple(
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
    )
    const offer = (event: Event) => {
      event.preventDefault()
      pending.current = event as InstallEvent
    }
    const done = () => {
      pending.current = null
      setAvailable(false)
      ref.current?.close()
    }
    mode.addEventListener('change', check)
    window.addEventListener('beforeinstallprompt', offer)
    window.addEventListener('appinstalled', done)
    return () => {
      mode.removeEventListener('change', check)
      window.removeEventListener('beforeinstallprompt', offer)
      window.removeEventListener('appinstalled', done)
    }
  }, [])
  function install() {
    const event = pending.current
    if (!event) {
      showHelp(true)
      return
    }
    pending.current = null
    void event.prompt().catch(() => showHelp(true))
  }
  return (
    <InstallContext.Provider value={available ? install : null}>
      {children}
      {help && (
        <dialog onClose={() => showHelp(false)} ref={ref} aria-labelledby="install-title">
          <form method="dialog" className="stack">
            <h2 id="install-title">Install {shop.name}</h2>
            <p>
              {apple
                ? 'Open this page in Safari. Tap Share, then Add to Home Screen and Add.'
                : 'Look for Install app or Add to Home screen in your browser menu. On Safari for Mac, choose File → Add to Dock.'}
            </p>
            <p>If the option is missing, bookmark this page. Bookings still work in your browser.</p>
            <button className="btn">Close</button>
          </form>
        </dialog>
      )}
    </InstallContext.Provider>
  )
}
