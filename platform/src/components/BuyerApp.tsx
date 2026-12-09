import { useEffect, useMemo, useRef, useState } from 'react'
import { findVariety } from '../data/extract'
import { dirOf, fmtDate, fmtTime, isArabic, LANG_NAME, PICKUP, summarySentence, tr, VARIETY, VARIETY_INFO } from '../data/i18n'
import { BUYER_QUESTIONS, BUYER_VOICE_DEMO } from '../data/phrases'
import type { Farm, Lang, Message, PickupDay, VarietyId } from '../data/types'
import { latestUpdate, useStore, type Store } from '../store'
import { useAutoTranslate } from '../speech/useAutoTranslate'
import { Farm3D } from './Farm3D'
import { AdoptCard, ListenButton, PostCard, PostsTab } from './FarmPosts'
import { InterpreterSheet } from './Interpreter'
import { cls, Icon, StatusPill, Txt, Voice } from './ui'

export function BuyerApp({ buyerId }: { buyerId: string }) {
  const st = useStore()
  const ui = st.ui[buyerId]
  const [bell, setBell] = useState(false)
  if (!ui.onboarded) return <TokenScreen buyerId={buyerId} />
  const buyer = st.buyers.find((b) => b.id === buyerId)!
  const unread = st.notifications.filter((n) => n.buyerId === buyerId && !n.read).length
  const go = (screen: typeof ui.screen) => st.setUi(buyerId, { screen, ...(screen === 'chats' ? { convId: undefined } : {}) })

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <Icon name="palm" size={22} />
          <span>Nakhlati</span>
        </div>
        <div className="row gap">
          <span className="chip chip-lang" title={LANG_NAME[buyer.lang]}>
            {buyer.name} · {buyer.langLabel}
          </span>
          <button
            className="icon-btn"
            onClick={() => {
              setBell(!bell)
              if (!bell) setTimeout(() => st.markRead(buyerId), 1200)
            }}
            aria-label="Notifications"
          >
            <Icon name="bell" />
            {unread > 0 && <span className="badge">{unread}</span>}
          </button>
        </div>
      </header>
      {bell && <Notifications buyerId={buyerId} onClose={() => setBell(false)} />}
      <main className="app-body">
        {ui.screen === 'feed' && <FeedScreen buyerId={buyerId} />}
        {ui.screen === 'explore' && <ExploreScreen buyerId={buyerId} />}
        {ui.screen === 'farm' && <FarmScreen buyerId={buyerId} farmId={ui.farmId} />}
        {ui.screen === 'chats' && <ChatsScreen buyerId={buyerId} />}
        {ui.screen === 'orders' && <OrdersScreen buyerId={buyerId} />}
      </main>
      <nav className="bottom-nav">
        {(
          [
            ['feed', 'feed', 'Feed'],
            ['explore', 'search', 'Explore'],
            ['farm', 'palm', 'Farm'],
            ['chats', 'chat', 'Chats'],
            ['orders', 'bag', 'Orders'],
          ] as const
        ).map(([id, icon, label]) => (
          <button key={id} className={cls(ui.screen === id && 'on')} onClick={() => go(id)}>
            <Icon name={icon} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}

// ---------------- onboarding ----------------

function TokenScreen({ buyerId }: { buyerId: string }) {
  const st = useStore()
  const [step, setStep] = useState<'idle' | 'reading' | 'done'>('idle')
  const tap = () => {
    setStep('reading')
    setTimeout(() => setStep('done'), 1100)
    setTimeout(() => st.tapToken(buyerId, 'oasis'), 2600)
  }
  return (
    <div className="token-screen">
      <img src="/img/liwa-festival.jpg" alt="" className="token-bg" />
      <div className="token-content">
        <div className="eyebrow">Liwa Festival · December 2025</div>
        <h2>Oasis Farm booth</h2>
        <p>Hold your phone near the palm token to step into the farm and follow its harvest.</p>
        <button className={cls('token', step !== 'idle' && 'reading')} onClick={tap} disabled={step !== 'idle'} aria-label="Tap the farm token">
          <svg viewBox="0 0 64 64" width="64" height="64">
            <path
              d="M32 56c0-12 .8-20 0-28M32 28c-5-7-13-8-19-5 6 .7 12 2 19 5zM32 28c5-7 13-8 19-5-6 .7-12 2-19 5zM32 28c-2.5-7-1.2-13 3.5-15.5-1.2 4.8-2 9.5-3.5 15.5zM32 28c-7-1-14 2.5-16.5 9.5 4.8-3.5 10.5-6.6 16.5-9.5zM32 28c7-1 14 2.5 16.5 9.5-4.8-3.5-10.5-6.6-16.5-9.5z"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
          {step !== 'idle' && <span className="token-wave" />}
        </button>
        <div className="token-status">
          {step === 'idle' && 'Tap the token (simulated NFC)'}
          {step === 'reading' && 'Reading token…'}
          {step === 'done' && (
            <span>
              ✓ Following Oasis Farm
              <br />
              <span className="muted-light">Months later… July 2026</span>
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

// ---------------- notifications ----------------

function Notifications({ buyerId, onClose }: { buyerId: string; onClose: () => void }) {
  const st = useStore()
  const buyer = st.buyers.find((b) => b.id === buyerId)!
  const list = st.notifications.filter((n) => n.buyerId === buyerId)
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet sheet-top" onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <strong>Notifications</strong>
          <label className="switch small">
            <input type="checkbox" checked={buyer.waAlerts} onChange={() => st.toggleWaAlerts(buyerId)} />
            <span>Also on WhatsApp</span>
          </label>
        </div>
        {list.length === 0 && <p className="muted small">Nothing yet. You’ll hear here when a farm you follow posts an update.</p>}
        {list.map((n) => (
          <div key={n.id} className={cls('notif', !n.read && 'unread')}>
            <div className="small muted">
              {farmById(st, n.farmId).name} · {fmtTime(n.ts)}
            </div>
            <Txt t={n.text} lang={buyer.lang} />
          </div>
        ))}
      </div>
    </div>
  )
}

// ---------------- feed ----------------

function FeedScreen({ buyerId }: { buyerId: string }) {
  const st = useStore()
  const buyer = st.buyers.find((b) => b.id === buyerId)!
  const follows = st.follows.filter((f) => f.buyerId === buyerId)
  const ids = follows.map((f) => f.farmId)
  const updates = st.updates.filter((u) => ids.includes(u.farmId)).sort((a, b) => b.ts - a.ts)
  return (
    <div className="screen">
      <h1 className="screen-title">Your farms</h1>
      <div className="row gap wrap">
        {follows.map((f) => (
          <button key={f.farmId} className="chip chip-farm" onClick={() => st.setUi(buyerId, { screen: 'farm', farmId: f.farmId, farmTab: 'overview' })}>
            {farmById(st, f.farmId).name}
            <span className="muted"> · {f.source === 'nfc' ? 'via token' : 'via search'}</span>
          </button>
        ))}
        {follows.length === 0 && <p className="muted">Follow a farm in Explore to see its harvest updates here.</p>}
      </div>
      {st.live.active && ids.includes('oasis') && (
        <button className="live-banner" onClick={() => st.setUi(buyerId, { screen: 'farm', farmId: 'oasis', farmTab: 'posts' })}>
          <span className="rec-dot" /> Salem is live from Oasis Farm — watch with captions in {buyer.langLabel}
        </button>
      )}
      {updates.map((u) => (
        <PostCard key={u.id} u={u} lang={buyer.lang} buyerId={buyerId} farm={farmById(st, u.farmId)} onFarm={() => st.setUi(buyerId, { screen: 'farm', farmId: u.farmId, farmTab: 'posts' })} />
      ))}
    </div>
  )
}

// ---------------- explore ----------------

function ExploreScreen({ buyerId }: { buyerId: string }) {
  const st = useStore()
  const buyer = st.buyers.find((b) => b.id === buyerId)!
  const [q, setQ] = useState('')
  const variety = findVariety(q)
  const wantsReady = /ripe|ready|now|this week|جاهز|رطب|तैयार/i.test(q)
  const results = useMemo(() => {
    const out: { farm: Farm; v: VarietyId }[] = []
    for (const farm of st.farms)
      for (const v of farm.varieties) {
        if (variety && v !== variety) continue
        if (!variety && !wantsReady) continue
        const s = st.status[`${farm.id}:${v}`]?.status
        if (!variety && s !== 'ready') continue
        out.push({ farm, v })
      }
    const rank = (x: { farm: Farm; v: VarietyId }) => ({ ready: 0, ripening: 1, sold_out: 2, off_season: 3 })[st.status[`${x.farm.id}:${x.v}`]?.status ?? 'off_season']
    return out.sort((a, b) => rank(a) - rank(b))
  }, [st.farms, st.status, variety, wantsReady])

  return (
    <div className="screen">
      <h1 className="screen-title">Explore</h1>
      <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Where can I get Barhi right now?" dir="auto" />
      <div className="row gap wrap">
        {['Where can I get Barhi right now?', 'What’s ripe this week?', 'Khalas'].map((s) => (
          <button key={s} className="chip chip-suggest" onClick={() => setQ(s)}>
            {s}
          </button>
        ))}
      </div>
      {(variety || wantsReady) && (
        <section className="card">
          <div className="small muted">Answer from the latest summaries of all farms</div>
          {results.length === 0 && <p className="muted">Nothing ripe right now.</p>}
          {results.map(({ farm, v }) => {
            const u = latestUpdate(st, farm.id, v)
            return (
              <button key={farm.id + v} className="result" onClick={() => st.setUi(buyerId, { screen: 'farm', farmId: farm.id, farmTab: 'overview' })}>
                <div className="row between">
                  <strong>
                    {farm.name} · <Txt t={VARIETY[v]} lang={buyer.lang} />
                  </strong>
                  <StatusPill status={st.status[`${farm.id}:${v}`]?.status ?? 'off_season'} lang={buyer.lang} />
                </div>
                <div className="small muted">
                  {u?.summary ? <Txt t={summarySentence(u.summary, buyer.lang)} lang={buyer.lang} /> : 'No update yet this season'}
                </div>
              </button>
            )
          })}
        </section>
      )}
      <h2 className="section-title">Farms in Al Dhafra</h2>
      {st.farms.map((farm, i) => {
        const following = st.follows.some((f) => f.buyerId === buyerId && f.farmId === farm.id)
        const ready = farm.varieties.filter((v) => st.status[`${farm.id}:${v}`]?.status === 'ready')
        return (
          <article key={farm.id} className="card farm-card">
            <button className="farm-card-cover" onClick={() => st.setUi(buyerId, { screen: 'farm', farmId: farm.id, farmTab: 'overview' })}>
              <img src="/img/date-farm.jpg" alt="" style={{ filter: `hue-rotate(${i * 14}deg) saturate(${1 - i * 0.12})`, objectPosition: `${30 + i * 25}% 50%` }} />
            </button>
            <div className="row between">
              <div>
                <strong>{farm.name}</strong> {farm.verified && <span className="verified" title="Verified farm">✓</span>}
                <div className="small muted">
                  {farm.farmer} · {farm.area}
                </div>
              </div>
              <button className={cls('btn btn-sm', following ? 'btn-ghost' : 'btn-primary')} onClick={() => st.toggleFollow(buyerId, farm.id)}>
                {following ? 'Following' : 'Follow'}
              </button>
            </div>
            <div className="row gap wrap">
              {ready.length ? (
                ready.map((v) => (
                  <span key={v} className="chip chip-ready">
                    <Txt t={VARIETY[v]} lang={buyer.lang} /> ready
                  </span>
                ))
              ) : (
                <span className="small muted">Nothing ripe right now</span>
              )}
            </div>
          </article>
        )
      })}
    </div>
  )
}

// ---------------- farm profile ----------------

function FarmScreen({ buyerId, farmId }: { buyerId: string; farmId: string }) {
  const st = useStore()
  const farm = farmById(st, farmId)
  const buyer = st.buyers.find((b) => b.id === buyerId)!
  const ui = st.ui[buyerId]
  const follow = st.follows.find((f) => f.buyerId === buyerId && f.farmId === farmId)
  const reviews = st.reviews.filter((r) => r.farmId === farmId)
  const avg = reviews.length ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : 0
  const tab = ui.farmTab

  return (
    <div className="screen farm">
      <div className="farm-cover">
        <img src="/img/date-farm.jpg" alt="" />
        <div className="farm-cover-text">
          <div className="ar small" dir="rtl">
            {farm.nameAr}
          </div>
          <h1>
            {farm.name} {farm.verified && <span className="verified">✓</span>}
          </h1>
          <div className="small">
            {farm.farmer} · {farm.area} · since {farm.founded}
          </div>
        </div>
      </div>
      <div className="row gap wrap">
        {farm.badges.map((b) => (
          <span key={b} className="chip chip-badge">
            {b}
          </span>
        ))}
      </div>
      <div className="farm-actions">
        <button className={cls('btn', follow ? 'btn-ghost' : 'btn-primary')} onClick={() => st.toggleFollow(buyerId, farmId)}>
          {follow ? (follow.source === 'nfc' ? '✓ Following · token' : '✓ Following') : 'Follow'}
        </button>
        <button className="btn btn-ghost" onClick={() => st.openChat(buyerId, farmId)}>
          <Icon name="chat" size={16} /> Message
        </button>
        <button className="btn btn-ghost" onClick={() => st.setUi(buyerId, { farmTab: '3d' })}>
          <Icon name="cube" size={16} /> 3D farm
        </button>
      </div>
      {farmId === 'oasis' && st.live.active && tab !== 'posts' && (
        <button className="live-banner" onClick={() => st.setUi(buyerId, { farmTab: 'posts' })}>
          <span className="rec-dot" /> Live now from the grove — tap to watch
        </button>
      )}
      <div className="tabs">
        {(
          [
            ['overview', 'Overview'],
            ['posts', `Posts (${st.updates.filter((u) => u.farmId === farmId).length})`],
            ['3d', '3D farm'],
            ['reviews', `Reviews (${reviews.length})`],
          ] as const
        ).map(([id, label]) => (
          <button key={id} className={cls(tab === id && 'on')} onClick={() => st.setUi(buyerId, { farmTab: id })}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          <section>
            <h2 className="section-title">Varieties</h2>
            {farm.varieties.map((v) => {
              const s = st.status[`${farmId}:${v}`]?.status ?? 'off_season'
              const u = latestUpdate(st, farmId, v)
              const alert = follow?.alerts.includes(v)
              return (
                <div key={v} className="variety">
                  <span className="variety-dot" style={{ background: VARIETY_INFO[v].color }} />
                  <div className="grow">
                    <div className="row between">
                      <strong>
                        {tr(VARIETY[v], 'en')}
                        {buyer.lang !== 'en' && (
                          <span className="muted">
                            {' '}
                            · <Txt t={VARIETY[v]} lang={buyer.lang} />
                          </span>
                        )}
                      </strong>
                      <StatusPill status={s} lang={buyer.lang} />
                    </div>
                    <div className="small muted">{VARIETY_INFO[v].taste}</div>
                    {u?.summary && (
                      <div className="small">
                        <Txt t={summarySentence(u.summary, buyer.lang)} lang={buyer.lang} /> <span className="muted">· {fmtDate(u.ts)}</span>
                      </div>
                    )}
                  </div>
                  <button
                    className={cls('icon-btn bell-toggle', alert && 'on')}
                    onClick={() => st.toggleAlert(buyerId, farmId, v)}
                    title={alert ? 'You’ll be notified when ripe' : 'Notify me when ripe'}
                  >
                    <Icon name="bell" size={18} />
                  </button>
                </div>
              )
            })}
            <p className="small muted">🔔 Tap the bell to be notified when a variety is ripe.</p>
          </section>
          <section>
            <AdoptCard farmId={farmId} buyerId={buyerId} />
          </section>
          <section>
            <h2 className="section-title">Trust</h2>
            <div className="metrics">
              <div>
                <strong>{farm.seasons}</strong>
                <span>seasons on Nakhlati</span>
              </div>
              <div>
                <strong>{farm.ordersFulfilled}</strong>
                <span>orders fulfilled</span>
              </div>
              <div>
                <strong>{farm.responseTime}</strong>
                <span>avg. reply time</span>
              </div>
              <div>
                <strong>{avg ? avg.toFixed(1) + '★' : '—'}</strong>
                <span>{reviews.length} reviews</span>
              </div>
            </div>
          </section>
          <section>
            <h2 className="section-title">Season calendar</h2>
            <SeasonCalendar farm={farm} />
          </section>
        </>
      )}

      {tab === 'posts' && <PostsTab farmId={farmId} buyerId={buyerId} />}
      {tab === '3d' && <Farm3D farmId={farmId} buyerId={buyerId} />}
      {tab === 'reviews' && (
        <section>
          {reviews.map((r) => (
            <div key={r.id} className="review">
              <div className="row between">
                <strong>{r.buyerName}</strong>
                <span className="stars">{'★'.repeat(r.rating) + '☆'.repeat(5 - r.rating)}</span>
              </div>
              <Txt t={r.text} lang={buyer.lang} />
              <div className="small muted">
                {fmtDate(r.ts)} · verified purchase
                {r.lang !== buyer.lang && ` · ${r.text[buyer.lang] ? 'translated from' : 'written in'} ${LANG_NAME[r.lang]}`}
              </div>
            </div>
          ))}
          {reviews.length === 0 && <p className="muted">No reviews yet. Only buyers with a completed order can leave one.</p>}
        </section>
      )}
    </div>
  )
}

const MONTHS = ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct']
function SeasonCalendar({ farm }: { farm: Farm }) {
  const st = useStore()
  const actual = (v: VarietyId, m: number) =>
    st.updates.some((u) => u.farmId === farm.id && u.summary?.variety === v && u.summary.status === 'ready' && new Date(u.ts).getMonth() + 1 === m)
  const nowMonth = new Date(st.now).getMonth() + 1
  return (
    <div className="calendar">
      <div />
      {MONTHS.map((m, i) => (
        <div key={m} className={cls('cal-head', i + 5 === nowMonth && 'now')}>
          {m}
        </div>
      ))}
      {farm.varieties.map((v) => (
        <Row key={v} v={v} />
      ))}
      <div className="cal-legend small muted">
        <span>
          <i className="cal-swatch typical" /> usual season
        </span>
        <span>
          <i className="cal-swatch actual">●</i> ripe in past updates
        </span>
      </div>
    </div>
  )
  function Row({ v }: { v: VarietyId }) {
    return (
      <>
        <div className="cal-label">{tr(VARIETY[v], 'en')}</div>
        {MONTHS.map((_, i) => {
          const m = i + 5
          return (
            <div key={m} className={cls('cal-cell', VARIETY_INFO[v].months.includes(m) && 'typical', m === nowMonth && 'now')}>
              {actual(v, m) && <span style={{ color: VARIETY_INFO[v].color }}>●</span>}
            </div>
          )
        })}
      </>
    )
  }
}

// ---------------- chats ----------------

function ChatsScreen({ buyerId }: { buyerId: string }) {
  const st = useStore()
  const ui = st.ui[buyerId]
  const buyer = st.buyers.find((b) => b.id === buyerId)!
  if (ui.convId) return <ChatView buyerId={buyerId} convId={ui.convId} />
  const convs = st.conversations.filter((c) => c.buyerId === buyerId)
  return (
    <div className="screen">
      <h1 className="screen-title">Chats</h1>
      {convs.length === 0 && <p className="muted">No chats yet. Open a farm and tap “Message”.</p>}
      {convs.map((c) => {
        const msgs = st.messages.filter((m) => m.convId === c.id)
        const last = msgs[msgs.length - 1]
        const farm = farmById(st, c.farmId)
        return (
          <button key={c.id} className="conv" onClick={() => st.setUi(buyerId, { convId: c.id })}>
            <span className="avatar">{farm.name[0]}</span>
            <span className="grow">
              <span className="row between">
                <strong>{farm.name}</strong>
                <span className="small muted">{last ? fmtDate(last.ts) : ''}</span>
              </span>
              <span className="small muted ellipsis">{last ? <Txt t={msgText(last, buyer.lang)} lang={buyer.lang} /> : 'Say hello'}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

const msgText = (m: Message, lang: Lang) => tr(m.translations, lang) || m.original

function ChatView({ buyerId, convId }: { buyerId: string; convId: string }) {
  const st = useStore()
  const conv = st.conversations.find((c) => c.id === convId)!
  const farm = farmById(st, conv.farmId)
  const buyer = st.buyers.find((b) => b.id === buyerId)!
  const msgs = st.messages.filter((m) => m.convId === convId).sort((a, b) => a.ts - b.ts)
  const [text, setText] = useState('')
  const [orderOpen, setOrderOpen] = useState(false)
  const [mic, setMic] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { const box = end.current?.parentElement; if (box) box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' }) }, [msgs.length])

  const send = () => {
    if (!text.trim()) return
    st.buyerAsk(buyerId, farm.id, { text })
    setText('')
  }

  return (
    <div className="chat">
      <div className="chat-header">
        <button className="icon-btn" onClick={() => st.setUi(buyerId, { convId: undefined })} aria-label="Back">
          <Icon name="back" />
        </button>
        <span className="avatar">{farm.name[0]}</span>
        <div className="grow">
          <strong>{farm.name}</strong>
          <div className="small muted">
            {farm.farmer.split(' ')[0]} replies on WhatsApp · auto-translated to {LANG_NAME[buyer.lang]}
          </div>
        </div>
      </div>
      <div className="chat-body">
        {msgs.map((m, i) => {
          const prev = msgs[i - 1]
          const newDay = !prev || new Date(prev.ts).toDateString() !== new Date(m.ts).toDateString()
          return (
            <div key={m.id}>
              {newDay && <div className="day-sep">{fmtDate(m.ts)}</div>}
              <ChatBubble m={m} lang={buyer.lang} farmer={farm.farmer.split(' ')[0]} />
            </div>
          )
        })}
        <div ref={end} />
      </div>
      <div className="quick">
        {BUYER_QUESTIONS.map((q) => (
          <button key={q.id} className="chip chip-suggest" onClick={() => st.buyerAsk(buyerId, farm.id, { questionId: q.id })}>
            <Txt t={q.t} lang={buyer.lang} />
          </button>
        ))}
      </div>
      <div className="composer">
        <button className="icon-btn" onClick={() => setOrderOpen(true)} title="Request an order">
          <Icon name="bag" />
        </button>
        <input
          value={text}
          dir="auto"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
          placeholder={isArabic(buyer.lang) ? 'اكتب رسالة…' : buyer.lang === 'hi' ? 'संदेश लिखें…' : 'Ask about the harvest…'}
        />
        {text.trim() ? (
          <button className="icon-btn send" onClick={send} aria-label="Send">
            <Icon name="send" />
          </button>
        ) : (
          <button className="icon-btn send" onClick={() => setMic(true)} aria-label="Speak" title="Speak — Salem gets it in Emirati Arabic">
            <Icon name="mic" />
          </button>
        )}
      </div>
      {mic && (
        <InterpreterSheet
          from={buyer.lang}
          to={buyer.lang === 'ar-AE' ? null : 'ar-AE'}
          title={`Speak to ${farm.farmer.split(' ')[0]}`}
          demo={[BUYER_VOICE_DEMO[buyer.lang]!]}
          sendLabel="Send voice message"
          onClose={() => setMic(false)}
          onSend={(r) => {
            st.buyerAsk(buyerId, farm.id, {
              text: r.original,
              voiceSeconds: r.seconds,
              translations: r.translated ? { [buyer.lang]: r.original, 'ar-AE': r.translated } : undefined,
            })
            setMic(false)
          }}
        />
      )}
      {orderOpen && <OrderSheet buyerId={buyerId} farmId={farm.id} onClose={() => setOrderOpen(false)} />}
    </div>
  )
}

function ChatBubble({ m, lang, farmer }: { m: Message; lang: Lang; farmer: string }) {
  const st = useStore()
  const [orig, setOrig] = useState(false)
  const mineMsg = m.sender === 'buyer'
  const have = m.originalLang === lang ? m.original : m.translations[lang]
  const auto = useAutoTranslate(m.id, m.original, m.originalLang, lang, !mineMsg && !have, (t) => st.patchMessage(m.id, lang, t), `Chat between a date farmer and a buyer`)
  const order = m.orderId ? st.orders.find((o) => o.id === m.orderId) : undefined
  if (m.sender === 'system')
    return (
      <div className="bubble-system">
        <Txt t={msgText(m, lang)} lang={lang} />
      </div>
    )
  const mine = m.sender === 'buyer'
  return (
    <div className={cls('bubble-row', mine ? 'mine' : 'theirs')}>
      <div className={cls('bubble', mine ? 'b-mine' : m.sender === 'assistant' ? 'b-ai' : 'b-farmer')}>
        {m.sender === 'assistant' && (
          <div className="bubble-tag">🤖 Assistant · {m.aiKind === 'handoff' ? 'passed to the farmer' : 'answered from farm data'}</div>
        )}
        {m.sender === 'farmer' && <div className="bubble-tag">{farmer} · via WhatsApp</div>}
        {m.audio && <Voice audio={m.audio} />}
        {mine ? (
          <Txt t={m.original} lang={lang} />
        ) : have ? (
          <Txt t={have} lang={lang} />
        ) : auto.streaming ? (
          <span className="streaming">
            <Txt t={auto.streaming} lang={lang} />
          </span>
        ) : (
          <>
            <span className={cls(isArabic(m.originalLang) && 'ar')} dir="auto">
              {m.original}
            </span>
            <span className="note">{auto.busy ? 'Translating…' : '⚠ Offline: no live translator, showing the original.'}</span>
          </>
        )}
        {m.audio && mine && m.translations['ar-AE'] && <span className="note">Salem hears: «{m.translations['ar-AE']}»</span>}
        {order && (
          <div className="order-inline">
            <StatusPillOrder status={order.status} />
          </div>
        )}
        {!mine && m.sender === 'farmer' && <ListenButton text={have} lang={lang} />}
        {!mine && m.sender === 'farmer' && have && m.originalLang !== lang && (
          <>
            <button className="link small" onClick={() => setOrig(!orig)}>
              {orig ? 'Hide original' : 'Show original'}
            </button>
            {orig && (
              <div className="original">
                <span className="ar" dir="rtl">
                  {m.original}
                </span>
                <span className="small muted">{LANG_NAME[m.originalLang]}{m.audio ? ' · voice transcript' : ''}</span>
              </div>
            )}
          </>
        )}
        <span className="bubble-time" dir="ltr">
          {fmtTime(m.ts)}
        </span>
      </div>
    </div>
  )
}

function StatusPillOrder({ status }: { status: string }) {
  const label = { requested: 'Waiting for the farmer', confirmed: 'Confirmed', declined: 'Declined', completed: 'Picked up' }[status]
  return <span className={cls('pill', `pill-order-${status}`)}>{label}</span>
}

function OrderSheet({ buyerId, farmId, onClose }: { buyerId: string; farmId: string; onClose: () => void }) {
  const st = useStore()
  const farm = farmById(st, farmId)
  const buyer = st.buyers.find((b) => b.id === buyerId)!
  const options = farm.varieties.filter((v) => ['ready', 'ripening'].includes(st.status[`${farmId}:${v}`]?.status ?? ''))
  const [v, setV] = useState<VarietyId | undefined>(
    options.find((x) => st.status[`${farmId}:${x}`]?.status === 'ready') ?? options[0],
  )
  const [kg, setKg] = useState(5)
  const [day, setDay] = useState<PickupDay>('sat')
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <strong>Request an order</strong>
        <p className="small muted">No payment yet — {farm.farmer.split(' ')[0]} confirms on WhatsApp and you pay at pickup.</p>
        <div className="field">
          <label>Variety</label>
          <div className="row gap wrap">
            {options.map((x) => (
              <button key={x} className={cls('chip chip-select', v === x && 'on')} onClick={() => setV(x)}>
                <Txt t={VARIETY[x]} lang={buyer.lang} /> · {st.status[`${farmId}:${x}`]?.status === 'ready' ? 'ready' : 'pre-order'}
              </button>
            ))}
            {options.length === 0 && <span className="muted small">Nothing in season right now.</span>}
          </div>
        </div>
        <div className="field">
          <label>Quantity</label>
          <div className="stepper">
            <button onClick={() => setKg(Math.max(1, kg - 1))}>−</button>
            <span>{kg} kg</span>
            <button onClick={() => setKg(Math.min(50, kg + 1))}>+</button>
          </div>
        </div>
        <div className="field">
          <label>Pickup</label>
          <div className="row gap">
            {(['thu', 'fri', 'sat'] as PickupDay[]).map((d) => (
              <button key={d} className={cls('chip chip-select', day === d && 'on')} onClick={() => setDay(d)}>
                <Txt t={PICKUP[d]} lang={buyer.lang} />
              </button>
            ))}
          </div>
        </div>
        <button
          className="btn btn-primary btn-block"
          disabled={!v}
          onClick={() => {
            if (!v) return
            st.buyerOrder(buyerId, farmId, v, kg, day)
            onClose()
          }}
        >
          Send request
        </button>
      </div>
    </div>
  )
}

// ---------------- orders ----------------

function OrdersScreen({ buyerId }: { buyerId: string }) {
  const st = useStore()
  const buyer = st.buyers.find((b) => b.id === buyerId)!
  const orders = st.orders.filter((o) => o.buyerId === buyerId).sort((a, b) => b.ts - a.ts)
  return (
    <div className="screen">
      <h1 className="screen-title">Orders</h1>
      {orders.length === 0 && <p className="muted">No orders yet. Open a chat with a farm and tap the bag icon to request one.</p>}
      {orders.map((o) => (
        <article key={o.id} className="card">
          <div className="row between">
            <strong>{farmById(st, o.farmId).name}</strong>
            <StatusPillOrder status={o.status} />
          </div>
          <div>
            <Txt t={VARIETY[o.variety]} lang={buyer.lang} /> · {o.kg} kg · pickup <Txt t={PICKUP[o.pickup]} lang={buyer.lang} />
          </div>
          <div className="small muted">Requested {fmtDate(o.ts)}</div>
          {o.status === 'requested' && <p className="small muted">Waiting for the farmer to confirm on WhatsApp.</p>}
          {o.status === 'confirmed' && (
            <button className="btn btn-primary btn-sm" onClick={() => st.completeOrder(o.id)}>
              <Icon name="check" size={16} /> Mark as picked up
            </button>
          )}
          {o.status === 'completed' && !o.reviewed && <ReviewForm orderId={o.id} lang={buyer.lang} />}
          {o.reviewed && <p className="small muted">Thanks — your review is on the farm’s profile.</p>}
        </article>
      ))}
    </div>
  )
}

function ReviewForm({ orderId, lang }: { orderId: string; lang: Lang }) {
  const st = useStore()
  const [rating, setRating] = useState(5)
  const [text, setText] = useState('')
  return (
    <div className="review-form">
      <div className="stars big">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} onClick={() => setRating(n)} className={n <= rating ? 'on' : ''}>
            ★
          </button>
        ))}
      </div>
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder="How were the dates?" dir={dirOf(lang)} />
      <button className="btn btn-primary btn-sm" onClick={() => st.leaveReview(orderId, rating, text)}>
        Post review
      </button>
    </div>
  )
}

function farmById(st: Store, id: string) {
  return st.farms.find((f) => f.id === id)!
}
