'use client'
import { InstallButton } from './install'
import { defaults } from '@/lib/business'
import { labels } from '@/lib/language'
import { useBusiness } from './business-context'
import { useState, useEffect, useCallback, useRef, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ArrowRight } from '@phosphor-icons/react/dist/ssr/ArrowRight'
import { List } from '@phosphor-icons/react/dist/ssr/List'
import { X } from '@phosphor-icons/react/dist/ssr/X'
import { type Catalog, type Shop, clock, minute, midnight } from '@/lib/model'
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}
export async function api<T = Record<string, never>>(
  action: string,
  body: object = {},
  signal?: AbortSignal,
): Promise<T> {
  let res
  try {
    res = await fetch('/api/' + action, {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'Content-Type': 'application/json', 'X-LibreBarber': '1' },
      cache: 'no-store',
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(15000)])
        : AbortSignal.timeout(15000),
    })
  } catch {
    throw new ApiError(
      'Connection lost. Check your network and retry. Your last change may have reached the shop.',
      0,
    )
  }
  const data = await res.json().catch(() => null)
  if (!res.ok || !data)
    throw new ApiError(data?.error || 'Unable to reach the shop. Please retry.', res.status)
  return data as T
}
export const message = (e: unknown) =>
  e instanceof Error ? e.message : 'Something went wrong. Try again.'
export function useLoad<T>(
  action: string,
  body: object = {},
  poll = 0,
  enabled = true,
  retainOnRefresh = false,
) {
  const key = JSON.stringify(body),
    [data, set] = useState<T>(),
    [error, fail] = useState(''),
    [loading, setLoading] = useState(true),
    active = useRef<AbortController | null>(null)
  const refresh = useCallback(async () => {
    if (!enabled) return
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    try {
      const d = await api<T>(action, JSON.parse(key), controller.signal)
      if (!controller.signal.aborted) {
        set(d)
        fail('')
      }
    } catch (e) {
      if (!controller.signal.aborted) {
        fail(message(e))
        if (e instanceof ApiError && [401, 403].includes(e.status)) set(undefined)
      }
    } finally {
      if (!controller.signal.aborted) {
        active.current = null
        setLoading(false)
      }
    }
  }, [action, key, enabled])
  useEffect(() => {
    let disposed = false
    if (!retainOnRefresh) set(undefined)
    setLoading(true)
    fail('')
    // Let Strict Mode finish its mount/cleanup cycle before starting the first read.
    queueMicrotask(() => {
      if (!disposed) void refresh()
    })
    let scheduled: ReturnType<typeof setTimeout> | undefined
    const update = () => {
      if (!enabled || !navigator.onLine || document.visibilityState !== 'visible') return
      clearTimeout(scheduled)
      scheduled = setTimeout(() => {
        if (!active.current && document.visibilityState === 'visible') void refresh()
      }, 80)
    }
    const timer = poll && enabled ? setInterval(update, poll) : undefined
    if (!enabled) return
    window.addEventListener('focus', update)
    window.addEventListener('online', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      disposed = true
      active.current?.abort()
      active.current = null
      clearTimeout(scheduled)
      clearInterval(timer)
      window.removeEventListener('focus', update)
      window.removeEventListener('online', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [refresh, poll, retainOnRefresh, enabled])
  return { data, error, refresh, loading }
}
export function useAction() {
  const [busy, set] = useState(false),
    [error, fail] = useState(''),
    [notice, say] = useState(''),
    lock = useRef(false)
  async function run(fn: () => Promise<void>, success = '') {
    if (lock.current) return
    lock.current = true
    set(true)
    fail('')
    say('')
    try {
      await fn()
      if (success) say(success)
    } catch (e) {
      fail(message(e))
    } finally {
      set(false)
      lock.current = false
    }
  }
  return {
    busy,
    error,
    notice,
    run,
    fail,
    say,
    feedback: busy ? (
      <p className="caption" role="status">
        Working…
      </p>
    ) : (
      <Feedback error={error} notice={notice} />
    ),
  }
}
export function Feedback({
  error,
  notice,
  retry,
}: {
  error?: string
  notice?: string
  retry?: () => void
}) {
  return (
    <div aria-live="polite" className="feedback">
      {error ? (
        <div role="alert" className="alert">
          {error}{' '}
          {retry && (
            <button className="link" onClick={retry}>
              Retry
            </button>
          )}
        </div>
      ) : notice ? (
        <div className="success">{notice}</div>
      ) : null}
    </div>
  )
}
export function Loading() {
  return (
    <div className="skeleton stack" role="status" aria-label="Loading">
      <i />
      <i />
      <i />
    </div>
  )
}
export function Logo() {
  const b = useBusiness()
  const standard = !b.logo && b.name === defaults.name
  return (
    <a className="brand" href="/" aria-label={b.name + ' home'}>
      {b.logo && (
        <img
          width="42"
          height="42"
          style={{ objectFit: 'contain', height: 42 }}
          src={'/shop-image/' + b.logo}
          alt=""
        />
      )}
      {standard && (
        <svg aria-hidden="true" viewBox="0 0 56 46">
          <path
            fill="currentColor"
            d="M1 3H11V9L1 15ZM1 19L11 13V21L1 27ZM1 31L11 25V34H21V43H1ZM24 3H41C54 3 58 16 49 22C59 27 56 43 42 43H24ZM33 12V19H40C46 19 46 12 40 12ZM33 26V34H41C47 34 47 26 41 26Z"
          />
        </svg>
      )}
      <span className={standard ? 'brand-type' : 'brand-type custom-name'}>
        <strong>{b.name}</strong>
      </span>
    </a>
  )
}
export function Header({ home = false }: { home?: boolean }) {
  const [open, toggle] = useState(false)
  const t = labels(useBusiness().language)
  const pathname = usePathname()
  const header = useRef<HTMLElement>(null)
  const menu = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    header.current?.querySelector<HTMLElement>('nav a')?.focus({ preventScroll: true })
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        toggle(false)
        menu.current?.focus()
      }
    }
    const outside = (e: PointerEvent) => {
      if (e.target instanceof Node && !header.current?.contains(e.target)) toggle(false)
    }
    const wide = window.matchMedia('(min-width: 861px)')
    const resize = () => {
      if (wide.matches) toggle(false)
    }
    document.addEventListener('keydown', close)
    document.addEventListener('pointerdown', outside)
    wide.addEventListener('change', resize)
    return () => {
      document.removeEventListener('keydown', close)
      document.removeEventListener('pointerdown', outside)
      wide.removeEventListener('change', resize)
    }
  }, [open])
  const section = (id: string) => (home ? '#' + id : '/#' + id)
  const current = (path: string) => pathname === path || pathname?.startsWith(path + '/')
  return (
    <header
      ref={header}
      className={'sitehead public-head ' + (home ? 'homehead ' : '') + (open ? 'open' : '')}
    >
      <div className="wrap flex items-center justify-between">
        <Logo />
        <nav id="public-navigation" aria-label="Main" onClick={() => toggle(false)}>
          <a href={section('styles')}>{t('Styles')}</a>
          <a href={section('prices')}>{t('Services')}</a>
          <Link href="/about" aria-current={current('/about') ? 'page' : undefined}>
            {t('About')}
          </Link>
          <Link href="/journal" aria-current={current('/journal') ? 'page' : undefined}>
            Journal
          </Link>
          <a href={section('visit')}>{t('Visit')}</a>
          <Link
            href="/account"
            className="phone-account"
            aria-current={current('/account') ? 'page' : undefined}
          >
            Account
          </Link>
          <InstallButton />
          <Link href="/bookings" aria-current={current('/bookings') ? 'page' : undefined}>
            {t('My bookings')}
          </Link>
          <Link href="/book" className="nav-book" aria-current={current('/book') ? 'page' : undefined}>
            {t('Book a cut')} <Arrow />
          </Link>
        </nav>
        <button
          ref={menu}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="public-navigation"
          className="menu"
          onClick={() => toggle(!open)}
        >
          {open ? <X size={26} /> : <List size={26} />}
        </button>
      </div>
    </header>
  )
}
export function SiteFooter({ demo = false }: { demo?: boolean }) {
  return (
    <footer className="editorial-footer">
      <div className="wrap">
        <Logo />
        <div className="footer-links">
          <InstallButton />
          <a href="/about">About</a>
          <a href="/journal">Journal</a>
          <a href="/bookings">My bookings</a>
          <a href="/account">Customer account</a>
          <a href="/staff/login">Staff sign-in</a>
        </div>
      </div>
      {demo && <p className="wrap">Local demo · Fictional staff · No real payments</p>}
    </footer>
  )
}
export function Arrow() {
  return <ArrowRight size={22} aria-hidden weight="regular" />
}
export function Dialog({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={title} onCancel={close}>
      <div className="row">
        <h2>{title}</h2>
        <button className="icon" onClick={close} aria-label="Close">
          <X size={22} />
        </button>
      </div>
      {children}
    </dialog>
  )
}
export function Terms({ shop }: { shop: Shop }) {
  const [show, set] = useState(false)
  return (
    <>
      <button type="button" className="link" onClick={() => set(true)}>
        Booking policy and privacy
      </button>
      {show && (
        <Dialog title="Booking policy and privacy" close={() => set(false)}>
          <div className="stack">
            <p>
              Your name and mobile number help the shop manage your visit and contact you about changes.
              For a child, use a parent or guardian’s details. Keep your link private.
            </p>
            <p>
              An unpaid request needs staff approval.
              {shop.deposits &&
                ' A GCash reference protects your time during review. Only a matched payment confirms a deposit.'}
            </p>
            <p>
              Change or cancel a confirmed visit at least {shop.cutoff} minutes before the start. After
              that, contact the shop.
            </p>
            <p>Pay at the shop · {shop.profile.payment}</p>
            <p>{shop.profile.cancellation}</p>
            <p>{shop.policy || 'Contact the shop about cancellations and refunds.'}</p>
            <a className="link" href={shop.facebook}>
              Contact the shop about your data
            </a>
          </div>
        </Dialog>
      )}
    </>
  )
}
export function Copy({ value, label = 'Copy private link' }: { value: string; label?: string }) {
  const [state, set] = useState('')
  return (
    <div className="stack smallgap">
      <button
        type="button"
        className="btn w-full"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value)
            set('Copied')
          } catch {
            set('Select and copy the link below.')
          }
        }}
      >
        {state === 'Copied' ? state : label}
      </button>
      {state && state !== 'Copied' && (
        <label>
          {state}
          <input readOnly value={value} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </div>
  )
}
export function hoursText(c: Catalog) {
  const h = c.hours[0],
    same = c.hours.every((x) => x.opens === h.opens && x.closes === h.closes && !x.closed)
  return same
    ? 'Open daily　·　' +
        [h.opens, h.closes]
          .map((n) => clock(midnight(c.today) + n * minute).replace(':00', ''))
          .join(' – ')
    : 'See opening hours'
}
export function Shell({ children, narrow = false }: { children: ReactNode; narrow?: boolean }) {
  return (
    <>
      <Header />
      <main id="main" className={narrow ? 'narrow stack public-content' : 'wrap content public-content'}>
        {children}
      </main>
    </>
  )
}
export function LoadState({ error, refresh }: { error: string; refresh: () => void }) {
  return error ? <Feedback error={error} retry={refresh} /> : <Loading />
}
