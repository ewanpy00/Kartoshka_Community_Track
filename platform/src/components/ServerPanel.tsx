import { fmtDateTime, QTY, summarySentence, tr, VARIETY } from '../data/i18n'
import type { LogKind } from '../data/types'
import { latestUpdate, useStore, windowLeftH, windowOpen } from '../store'
import { cls, StatusPill } from './ui'

const KIND: Record<LogKind, string> = {
  store: 'DB',
  stt: 'Speech→text',
  extract: 'Extract',
  translate: 'Translate',
  route: 'Route',
  whatsapp: 'WhatsApp',
  template: 'Template $',
  assistant: 'Assistant',
  alert: 'Alert',
  order: 'Order',
}

/** What the Nakhlati server is doing: one conversation, two channels. */
export function ServerLog() {
  const st = useStore()
  const open = windowOpen(st)
  const openQs = st.wa.filter((w) => w.link && !w.answered).length
  return (
    <div className="server">
      <div className="server-head">
        <strong>Nakhlati server</strong>
        <span className="small muted">one conversation · two channels</span>
      </div>
      <div className="server-stats">
        <div className={cls('stat', open ? 'ok' : 'warn')}>
          <span>WhatsApp 24h window</span>
          <strong>{open ? `open · ${windowLeftH(st)} h left` : 'closed → paid template'}</strong>
        </div>
        <div className="stat">
          <span>Open questions for Salem</span>
          <strong>{openQs}</strong>
        </div>
        <div className="stat">
          <span>Harvest updates</span>
          <strong>{st.updates.length}</strong>
        </div>
      </div>
      <div className="server-log">
        {st.log.map((l) => (
          <div key={l.id} className="log-row">
            <span className={cls('log-kind', `k-${l.kind}`)}>{KIND[l.kind]}</span>
            <span className="log-text">{l.text}</span>
            <span className="log-time">{fmtDateTime(l.ts).split(', ')[1] ?? fmtDateTime(l.ts)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function CoopDashboard() {
  const st = useStore()
  const allVarieties = ['khenaizi', 'khalas', 'barhi', 'lulu', 'fard'] as const
  const ready = st.farms.flatMap((f) => f.varieties.filter((v) => st.status[`${f.id}:${v}`]?.status === 'ready').map((v) => ({ f, v })))
  const surplus = ready.filter(({ f, v }) => latestUpdate(st, f.id, v)?.summary?.qty === 'plenty')
  const openQs = st.wa.filter((w) => w.link && !w.answered).length
  const followers = new Set(st.follows.map((f) => f.buyerId)).size
  const recent = [...st.updates].sort((a, b) => b.ts - a.ts).slice(0, 6)

  return (
    <div className="coop">
      <h1>Al Dhafra co-op · harvest overview</h1>
      <p className="muted">What the farms reported, in one place. Built from the same harvest updates the buyers and their adopted palms use.</p>
      <div className="kpis">
        <div className="kpi">
          <strong>{st.farms.length}</strong>
          <span>farms on Nakhlati</span>
        </div>
        <div className="kpi">
          <strong>{ready.length}</strong>
          <span>varieties ripe now</span>
        </div>
        <div className="kpi">
          <strong>{followers}</strong>
          <span>buyers following farms</span>
        </div>
        <div className="kpi">
          <strong>{openQs}</strong>
          <span>buyer questions waiting</span>
        </div>
        <div className="kpi">
          <strong>{st.orders.length}</strong>
          <span>orders this season</span>
        </div>
      </div>
      <div className="coop-grid">
        <section className="card">
          <h2 className="section-title">What is ripe where</h2>
          <table className="ripe-table">
            <thead>
              <tr>
                <th>Farm</th>
                {allVarieties.map((v) => (
                  <th key={v}>{tr(VARIETY[v], 'en')}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {st.farms.map((f) => (
                <tr key={f.id}>
                  <td>
                    <strong>{f.name}</strong>
                    <div className="small muted">{f.area}</div>
                  </td>
                  {allVarieties.map((v) => {
                    if (!f.varieties.includes(v)) return <td key={v} className="muted">—</td>
                    const s = st.status[`${f.id}:${v}`]?.status ?? 'off_season'
                    const u = latestUpdate(st, f.id, v)
                    return (
                      <td key={v}>
                        <StatusPill status={s} />
                        {u?.summary && u.summary.qty !== 'unknown' && <div className="small muted">{tr(QTY[u.summary.qty], 'en')}</div>}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="card">
          <h2 className="section-title">Surplus watch</h2>
          {surplus.length === 0 && <p className="muted small">No farm reports a large surplus right now.</p>}
          {surplus.map(({ f, v }) => (
            <div key={f.id + v} className="surplus">
              <strong>{tr(VARIETY[v], 'en')}</strong> at {f.name}
              <div className="small muted">Reported “plenty” — a good candidate for a co-op promotion or wholesale buyer.</div>
            </div>
          ))}
          <h2 className="section-title">Latest updates</h2>
          {recent.map((u) => (
            <div key={u.id} className="recent">
              <span className="small muted">{fmtDateTime(u.ts)}</span>
              <span>
                <strong>{st.farms.find((f) => f.id === u.farmId)?.name}</strong> · {u.translations.en ?? (u.summary ? summarySentence(u.summary, 'en') : u.original)}
              </span>
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}
