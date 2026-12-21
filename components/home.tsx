'use client'
import { Clock } from '@phosphor-icons/react/dist/ssr/Clock'
import { MapPin } from '@phosphor-icons/react/dist/ssr/MapPin'
import { ArrowUpRight } from '@phosphor-icons/react/dist/ssr/ArrowUpRight'
import { Plus } from '@phosphor-icons/react/dist/ssr/Plus'
import { type Catalog, money, maps, clock, midnight, minute } from '@/lib/model'
import { Header, Logo, Arrow, Terms, hoursText, useLoad, LoadState } from './ui'
export function Home({ initial }: { initial?: Catalog }) {
  const l = useLoad<Catalog>('catalog', {}, 0, !initial),
    c = initial || l.data
  if (!c)
    return (
      <>
        <Header />
        <main id="main" className="narrow">
          <h1>Urban Cuts Kabacan</h1>
          <LoadState {...l} />
        </main>
      </>
    )
  const { shop, services, team } = c
  const faq = [
    [
      'Do I need an account?',
      'No. Book as a guest and save your private link to check or change your visit. An account keeps all your visits together.',
    ],
    [
      'Is the hair wash included?',
      'Yes. Every haircut includes a free wash within your scheduled time.',
    ],
    [
      'Can I choose my barber?',
      'Choose a name or select any available barber to see the widest choice of times.',
    ],
    [
      'How does GCash priority work?',
      shop.deposits === false
        ? 'GCash is paused. You can request a visit for staff approval.'
        : 'When review is available, a deposit holds the slot while staff check your payment. Wait for confirmation before visiting.',
    ],
    [
      'Can I pay at the shop?',
      'Yes. Choose “Request without a deposit.” Your time stays open until staff approve it.',
    ],
    [
      'Can I change my booking?',
      `Use your private link or My bookings at least ${shop.cutoff} minutes before your confirmed start. Contact the shop for later changes.`,
    ],
  ]
  return (
    <>
      <Header home />
      <main id="main">
        <section className={'hero ' + (!shop.demo ? 'plain' : '')}>
          <div className="hero-inner">
            <div className="hero-copy">
              <div className="eyebrow marker">Urban Cuts Kabacan</div>
              <h1>A fresh cut, on your schedule.</h1>
              <p className="tagline">
                Choose your barber and reserve a time that works for you. Every haircut includes a free
                wash.
              </p>
              <a className="btn brass ts-button" href="/book">
                Book a haircut <Arrow />
              </a>
              <div className="facts">
                <a href="#visit">
                  <Clock />
                  {hoursText(c)}
                </a>
                <a href={maps(shop)}>
                  <MapPin />
                  {shop.address}
                </a>
              </div>
            </div>
            {shop.demo && (
              <div className="photo">
                <img
                  src="/demo-photo?width=1254"
                  srcSet="/demo-photo?width=640 640w, /demo-photo?width=1254 1254w"
                  sizes="(max-width: 760px) 90vw, 45vw"
                  width={1254}
                  height={1254}
                  alt="A barber combing a freshly faded haircut"
                  fetchPriority="high"
                />
              </div>
            )}
          </div>
        </section>
        <section id="prices" className="wrap prices">
          <div className="row">
            <h2>Haircuts</h2>
            <strong>Every haircut includes a free hair wash.</strong>
          </div>
          <div className="menu-cuts">
            {services.map((s) => (
              <a key={s.id} href={'/book?service=' + s.id}>
                <div>
                  <h3>{s.name}</h3>
                  <p>
                    {s.chair === 'adult' ? 'Adult' : 'Kids’'} chair <strong>{money(s.price)}</strong>
                  </p>
                </div>
                <span>
                  <Arrow />
                </span>
              </a>
            ))}
          </div>
        </section>
        <section id="barbers" className="below">
          <div className="wrap split">
            <div>
              <div className="eyebrow">The team</div>
              <h2>Choose your barber</h2>
              <p>Pick a name or see all available times.</p>
            </div>
            <div>
              {team.map((m) => (
                <a key={m.id} className="barber-row row" href={'/book?barber=' + m.id}>
                  <span>{m.name}</span>
                  <Arrow />
                </a>
              ))}
              {!team.length && <p>Contact the shop for the current roster.</p>}
            </div>
          </div>
        </section>
        <section id="visit" className="wrap split">
          <div>
            <div className="eyebrow">Visit us</div>
            <h2>{shop.address}</h2>
            <p>{hoursText(c)}</p>
            {hoursText(c).startsWith('See') &&
              c.hours.map((h) => (
                <p key={h.dow}>
                  {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][h.dow]}{' '}
                  ·{' '}
                  {h.closed
                    ? 'Closed'
                    : [h.opens, h.closes].map((n) => clock(midnight(c.today) + n * minute)).join(' – ')}
                </p>
              ))}
          </div>
          <div className="stack">
            <a className="btn" href={maps(shop)}>
              Get directions <ArrowUpRight size={20} />
            </a>
            <a className="btn secondary" href={shop.facebook}>
              Urban Cuts on Facebook <ArrowUpRight size={20} />
            </a>
          </div>
        </section>
        <section className="below">
          <div className="wrap split">
            <div>
              <div className="eyebrow">Before your visit</div>
              <h2>Common questions</h2>
              <Terms shop={shop} />
            </div>
            <div>
              {faq.map(([q, a]) => (
                <details key={q}>
                  <summary className="row">
                    {q}
                    <Plus size={18} />
                  </summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>
      <footer className="home-footer">
        <div className="wrap row">
          <Logo />
          <a href="/bookings">My bookings</a>
          <a href="/staff/login">Staff sign-in</a>
        </div>
        {shop.demo && (
          <p className="wrap">Local demo · Fictional staff and AI-generated photo · No real payments</p>
        )}
      </footer>
    </>
  )
}
