import { clock, type Dashboard, type FloorVisit } from '@/lib/model'

export function ShopFloor({ d, open }: { d: Dashboard; open: (id: string) => void }) {
  const visits = d.floor || []
  const service = visits.filter((v) => v.attendance === 'in-service')
  const waiting = visits.filter((v) => v.attendance === 'checked-in')
  const walkIns = waiting.filter((v) => v.source === 'walk-in').sort((a, b) =>
    Date.parse(a.checked_in_at || a.starts_at) - Date.parse(b.checked_in_at || b.starts_at))
  const next = visits.filter((v) => v.attendance === 'scheduled' && Date.parse(v.starts_at) >= d.now).slice(0, 3)
  const group = (title: string, rows: FloorVisit[], empty: string) => (
    <div className="floor-group">
      <h3>{title} <span>{rows.length}</span></h3>
      {rows.length ? rows.map((v) => (
        <button key={v.id} className="floor-visit" onClick={() => open(v.id)}>
          <b>{v.name}</b><span>{clock(v.starts_at)} · {v.assigned || v.title}</span>
        </button>
      )) : <p className="caption">{empty}</p>}
    </div>
  )
  return (
    <section className="shop-floor stack smallgap" aria-label="Live shop overview">
      <div className="row flex-wrap">
        <h2>Shop floor</h2>
        <span className="caption">Updated {clock(d.now)}</span>
      </div>
      <h3>Chairs right now</h3>
      <div className="chairs">
        {d.chairs.map((c) => {
          const occupant = service.find((v) => v.chair === c.id)
          return (
            <div key={c.id} className={c.active && !c.busy ? 'success' : 'info'}>
              <b>{c.name}</b>
              <div>● {!c.active ? 'Closed' : occupant ? 'In service' : c.busy ? 'Booked' : 'Available'}</div>
              {occupant && <span className="caption">{occupant.name}</span>}
            </div>
          )
        })}
      </div>
      <div className="floor-groups">
        {group('In service', service, 'No active services.')}
        {group('Waiting', waiting, 'No checked-in guests waiting.')}
        {group('Coming up', next, 'No more scheduled visits today.')}
      </div>
      <div className="floor-group">
        <h3>Walk-in queue <span>{walkIns.length}</span></h3>
        {walkIns.length ? walkIns.map((v, i) => (
          <button key={v.id} className="floor-visit" onClick={() => open(v.id)}>
            <b>{i + 1}. {v.name}</b><span>{v.title} · Planned {clock(v.starts_at)}</span>
          </button>
        )) : <p className="caption">No walk-ins are waiting.</p>}
      </div>
    </section>
  )
}
