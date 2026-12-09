import { lazy, Suspense, useMemo, useState } from 'react'
import { findVariety } from '../data/extract'
import { dirOf, fmtDate, fmtTime, LANG_NAME, PICKUP, summarySentence, tr, VARIETY, VARIETY_INFO } from '../data/i18n'
import type { Farm, Lang, VarietyId } from '../data/types'
import { latestUpdate, useStore, type Store } from '../store'
import { AdoptCard, PostCard, PostsTab, RipenessJourney } from '../components/FarmPosts'
import { cls, Icon, StatusPill, Txt } from '../components/ui'
import { go, navigate } from './router'
import { StatusPillOrder } from './Messages'

const Farm3D = lazy(() => import('../components/Farm3D').then(({ Farm3D }) => ({ default: Farm3D })))

export const farmById = (st: Store, id: string) => st.farms.find((f) => f.id === id)!
const useBuyer = (buyerId: string) => useStore((s) => s.buyers.find((b) => b.id === buyerId)!)
const toFarm = (farmId: string, farmTab: 'overview' | 'posts' | '3d' | 'reviews' = 'overview') => go({ screen: 'farm', farmId, farmTab })

/** Cover photo per farm: one stock photo, tinted and shifted so farms look different. */
export function FarmCover({ farm, className }: { farm: Farm; className?: string }) {
  const st = useStore()
  const i = st.farms.findIndex((f) => f.id === farm.id)
  return (
    <img
      src="/img/date-farm.jpg"
      alt=""
      className={className}
      style={{ filter: `hue-rotate(${i * 14}deg) saturate(${1 - i * 0.12})`, objectPosition: `${30 + i * 25}% 50%` }}
    />
  )
}

// ---------------- home ----------------

export function HomePage({ buyerId }: { buyerId: string }) {
  const st = useStore()
  const buyer = useBuyer(buyerId)
  const ready = st.farms.flatMap((farm) => farm.varieties.filter((v) => st.status[`${farm.id}:${v}`]?.status === 'ready').map((v) => ({ farm, v })))
  const ripening = st.farms.flatMap((farm) => farm.varieties.filter((v) => st.status[`${farm.id}:${v}`]?.status === 'ripening').map((v) => ({ farm, v })))
  const latest = [...st.updates].sort((a, b) => b.ts - a.ts).slice(0, 4)
  const follows = st.follows.filter((f) => f.buyerId === buyerId)

  return (
    <div className="home">
      <section className="hero">
        <img src="/img/date-farm.jpg" alt="" className="hero-bg" />
        <div className="container hero-inner">
          <div className="eyebrow">Al Dhafra · Liwa oasis</div>
          <h1>Dates from Liwa, straight from the farmer.</h1>
          <p>
            Follow the farms you met at Liwa Festival through the whole season. Farmers talk in Emirati Arabic. You read, listen, ask and order in{' '}
            {LANG_NAME[buyer.lang]}.
          </p>
          <div className="row gap wrap">
            <button className="btn btn-primary btn-lg" onClick={() => go({ screen: 'explore' })}>
              Explore farms
            </button>
            <button className="btn btn-glass btn-lg" onClick={() => navigate('/t/oasis')}>
              I tapped a token at the festival
            </button>
          </div>
          <div className="hero-stats">
            <span>
              <strong>{st.farms.length}</strong> verified farms
            </span>
            <span>
              <strong>{ready.length}</strong> varieties ripe now
            </span>
            <span>
              <strong>4</strong> languages & dialects
            </span>
          </div>
        </div>
      </section>

      <div className="container stack-lg">
        {st.live.active && (
          <button className="live-banner" onClick={() => toFarm('oasis', 'posts')}>
            <span className="rec-dot" /> Salem is live from Oasis Farm — watch with captions in {buyer.langLabel}
          </button>
        )}

        {follows.length > 0 && (
          <section className="welcome card">
            <div className="row between wrap gap">
              <div>
                <strong>Welcome back, {buyer.name}.</strong>
                <div className="small muted">
                  You follow {follows.map((f) => farmById(st, f.farmId).name).join(', ')}.
                </div>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => go({ screen: 'feed' })}>
                Open your feed →
              </button>
            </div>
          </section>
        )}

        <section>
          <div className="section-head">
            <h2>Ripe right now</h2>
            <button className="link" onClick={() => go({ screen: 'explore' })}>
              Search all farms →
            </button>
          </div>
          <div className="ripe-grid">
            {[...ready, ...ripening].map(({ farm, v }) => {
              const u = latestUpdate(st, farm.id, v)
              const s = st.status[`${farm.id}:${v}`]?.status ?? 'off_season'
              return (
                <button key={farm.id + v} className="ripe-card" onClick={() => toFarm(farm.id)}>
                  <span className="ripe-swatch" style={{ background: VARIETY_INFO[v].color }} />
                  <span className="grow">
                    <span className="row between">
                      <strong>
                        <Txt t={VARIETY[v]} lang={buyer.lang} />
                      </strong>
                      <StatusPill status={s} lang={buyer.lang} />
                    </span>
                    <span className="small muted">{farm.name}</span>
                    {u?.summary && (
                      <span className="small">
                        <Txt t={summarySentence(u.summary, buyer.lang)} lang={buyer.lang} />
                      </span>
                    )}
                  </span>
                </button>
              )
            })}
            {ready.length + ripening.length === 0 && <p className="muted">Nothing is ripening right now. Follow a farm to hear first.</p>}
          </div>
        </section>

        <section>
          <div className="section-head">
            <h2>Farms in Al Dhafra</h2>
          </div>
          <div className="grid-3">
            {st.farms.map((farm) => (
              <FarmCard key={farm.id} farm={farm} buyerId={buyerId} />
            ))}
          </div>
        </section>

        <section className="how">
          <h2>How it works</h2>
          <div className="grid-3">
            <div className="how-step">
              <span className="how-n">1</span>
              <strong>Tap the token at Liwa Festival</strong>
              <p className="small muted">The palm token at each booth opens the farm’s page and follows it. Nothing to install.</p>
            </div>
            <div className="how-step">
              <span className="how-n">2</span>
              <strong>The farmer sends a voice note</strong>
              <p className="small muted">
                On WhatsApp, in Emirati Arabic. Nakhlati transcribes it, picks out variety · stage · quantity · timing and translates it.
              </p>
            </div>
            <div className="how-step">
              <span className="how-n">3</span>
              <strong>Read, ask and order in your language</strong>
              <p className="small muted">You get an alert when your variety is ripe, chat by text or voice, and pick up at the farm.</p>
            </div>
          </div>
        </section>

        <section>
          <div className="section-head">
            <h2>Latest from the farms</h2>
            <button className="link" onClick={() => go({ screen: 'feed' })}>
              Your feed →
            </button>
          </div>
          <div className="grid-2 posts-grid">
            {latest.map((u) => (
              <PostCard key={u.id} u={u} lang={buyer.lang} buyerId={buyerId} farm={farmById(st, u.farmId)} onFarm={() => toFarm(u.farmId, 'posts')} />
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}

export function FarmCard({ farm, buyerId }: { farm: Farm; buyerId: string }) {
  const st = useStore()
  const buyer = useBuyer(buyerId)
  const following = st.follows.some((f) => f.buyerId === buyerId && f.farmId === farm.id)
  const ready = farm.varieties.filter((v) => st.status[`${farm.id}:${v}`]?.status === 'ready')
  const reviews = st.reviews.filter((r) => r.farmId === farm.id)
  const avg = reviews.length ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : 0
  return (
    <article className="card farm-card">
      <button className="farm-card-cover" onClick={() => toFarm(farm.id)} aria-label={`Open ${farm.name}`}>
        <FarmCover farm={farm} />
        {st.live.active && farm.id === 'oasis' && (
          <span className="cover-live">
            <span className="rec-dot" /> Live
          </span>
        )}
      </button>
      <div className="row between">
        <button className="farm-card-title" onClick={() => toFarm(farm.id)}>
          <strong>{farm.name}</strong> {farm.verified && <span className="verified" title="Verified farm">✓</span>}
          <div className="small muted">
            {farm.farmer} · {farm.area}
            {avg ? ` · ${avg.toFixed(1)}★` : ''}
          </div>
        </button>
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
}

// ---------------- NFC token landing ----------------

export function TokenPage({ farmId }: { farmId: string }) {
  const st = useStore()
  const farm = st.farms.find((f) => f.id === farmId) ?? st.farms[0]
  const [step, setStep] = useState<'idle' | 'reading' | 'done'>('idle')
  const tap = () => {
    setStep('reading')
    setTimeout(() => setStep('done'), 1100)
    setTimeout(() => st.tapToken(st.activeBuyerId, farm.id), 2600)
  }
  return (
    <div className="token-page">
      <img src="/img/liwa-festival.jpg" alt="" className="token-bg" />
      <div className="token-content">
        <div className="eyebrow">Liwa Festival · December 2025 · nakhlati.ae/t/{farm.id}</div>
        <h2>{farm.name} booth</h2>
        <p>
          This is the page a visitor’s phone opens from the palm token. Tap it to step into the farm and follow its harvest — no app, just this website.
        </p>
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
              ✓ Following {farm.name}
              <br />
              <span className="muted-light">Months later… July 2026</span>
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

// ---------------- notifications (header dropdown) ----------------

export function NotificationsMenu({ buyerId, onClose }: { buyerId: string; onClose: () => void }) {
  const st = useStore()
  const buyer = useBuyer(buyerId)
  const list = st.notifications.filter((n) => n.buyerId === buyerId)
  return (
    <>
      <div className="menu-backdrop" onClick={onClose} />
      <div className="menu notif-menu">
        <div className="row between">
          <strong>Notifications</strong>
          <label className="switch small">
            <input type="checkbox" checked={buyer.waAlerts} onChange={() => st.toggleWaAlerts(buyerId)} />
            <span>Also on WhatsApp</span>
          </label>
        </div>
        {list.length === 0 && <p className="muted small">Nothing yet. You’ll hear here when a farm you follow posts an update.</p>}
        {list.map((n) => (
          <button
            key={n.id}
            className={cls('notif', !n.read && 'unread')}
            onClick={() => {
              toFarm(n.farmId)
              onClose()
            }}
          >
            <div className="small muted">
              {farmById(st, n.farmId).name} · {fmtDate(n.ts)} {fmtTime(n.ts)}
            </div>
            <Txt t={n.text} lang={buyer.lang} />
          </button>
        ))}
      </div>
    </>
  )
}

// ---------------- feed ----------------

export function FeedPage({ buyerId }: { buyerId: string }) {
  const st = useStore()
  const buyer = useBuyer(buyerId)
  const follows = st.follows.filter((f) => f.buyerId === buyerId)
  const ids = follows.map((f) => f.farmId)
  const updates = st.updates.filter((u) => ids.includes(u.farmId)).sort((a, b) => b.ts - a.ts)
  const ripe = st.farms
    .filter((f) => ids.includes(f.id))
    .flatMap((farm) => farm.varieties.filter((v) => st.status[`${farm.id}:${v}`]?.status === 'ready').map((v) => ({ farm, v })))
  const alerts = follows.flatMap((f) => f.alerts.map((v) => ({ farmId: f.farmId, v })))

  return (
    <div className="container page">
      <h1 className="page-title">Your feed</h1>
      <div className="layout-side">
        <div className="stack">
          {st.live.active && ids.includes('oasis') && (
            <button className="live-banner" onClick={() => toFarm('oasis', 'posts')}>
              <span className="rec-dot" /> Salem is live from Oasis Farm — watch with captions in {buyer.langLabel}
            </button>
          )}
          {updates.map((u) => (
            <PostCard key={u.id} u={u} lang={buyer.lang} buyerId={buyerId} farm={farmById(st, u.farmId)} onFarm={() => toFarm(u.farmId, 'posts')} />
          ))}
          {follows.length === 0 && (
            <div className="card empty">
              <strong>You don’t follow any farms yet.</strong>
              <p className="small muted">Tap a token at Liwa Festival or follow a farm from the farm list.</p>
              <button className="btn btn-primary btn-sm" onClick={() => go({ screen: 'explore' })}>
                Browse farms
              </button>
            </div>
          )}
        </div>
        <aside className="stack sidebar">
          <div className="card">
            <strong>Farms you follow</strong>
            {follows.map((f) => (
              <button key={f.farmId} className="side-farm" onClick={() => toFarm(f.farmId)}>
                <FarmCover farm={farmById(st, f.farmId)} className="side-farm-img" />
                <span className="grow">
                  <strong>{farmById(st, f.farmId).name}</strong>
                  <span className="small muted"> · {f.source === 'nfc' ? 'via festival token' : 'via search'}</span>
                </span>
              </button>
            ))}
            {follows.length === 0 && <span className="small muted">None yet.</span>}
          </div>
          <div className="card">
            <strong>Ripe at your farms</strong>
            {ripe.map(({ farm, v }) => (
              <div key={farm.id + v} className="row between small">
                <span>
                  <span className="dot" style={{ background: VARIETY_INFO[v].color }} /> <Txt t={VARIETY[v]} lang={buyer.lang} /> · {farm.name}
                </span>
                <button className="link small" onClick={() => st.openChat(buyerId, farm.id)}>
                  Order →
                </button>
              </div>
            ))}
            {ripe.length === 0 && <span className="small muted">Nothing ripe yet.</span>}
          </div>
          <div className="card">
            <strong>🔔 Your ripeness alerts</strong>
            {alerts.map((a) => (
              <div key={a.farmId + a.v} className="small">
                <Txt t={VARIETY[a.v]} lang={buyer.lang} /> · {farmById(st, a.farmId).name}
              </div>
            ))}
            {alerts.length === 0 && <span className="small muted">Turn on the bell next to a variety on a farm page.</span>}
          </div>
        </aside>
      </div>
    </div>
  )
}

// ---------------- farms (search) ----------------

export function FarmsPage({ buyerId }: { buyerId: string }) {
  const st = useStore()
  const buyer = useBuyer(buyerId)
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
    <div className="container page">
      <h1 className="page-title">Farms</h1>
      <div className="search-wrap">
        <Icon name="search" />
        <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Where can I get Barhi right now?" dir="auto" />
      </div>
      <div className="row gap wrap">
        {['Where can I get Barhi right now?', 'What’s ripe this week?', 'Khalas', 'خنيزي'].map((s) => (
          <button key={s} className="chip chip-suggest" onClick={() => setQ(s)}>
            {s}
          </button>
        ))}
      </div>
      {(variety || wantsReady) && (
        <section className="card answer">
          <div className="small muted">Answer from the latest voice updates of all farms</div>
          {results.length === 0 && <p className="muted">Nothing ripe right now.</p>}
          {results.map(({ farm, v }) => {
            const u = latestUpdate(st, farm.id, v)
            return (
              <button key={farm.id + v} className="result" onClick={() => toFarm(farm.id)}>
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
      <div className="section-head">
        <h2>All farms in Al Dhafra</h2>
      </div>
      <div className="grid-3">
        {st.farms.map((farm) => (
          <FarmCard key={farm.id} farm={farm} buyerId={buyerId} />
        ))}
      </div>
    </div>
  )
}

// ---------------- farm page ----------------

export function FarmPage({ buyerId, farmId }: { buyerId: string; farmId: string }) {
  const st = useStore()
  const farm = st.farms.find((f) => f.id === farmId)
  const buyer = useBuyer(buyerId)
  const tab = st.ui[buyerId].farmTab
  if (!farm)
    return (
      <div className="container page">
        <p className="muted">This farm doesn’t exist.</p>
      </div>
    )
  const follow = st.follows.find((f) => f.buyerId === buyerId && f.farmId === farmId)
  const reviews = st.reviews.filter((r) => r.farmId === farmId)
  const posts = st.updates.filter((u) => u.farmId === farmId)
  const latest = [...posts].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.ts - a.ts).slice(0, 2)
  const setTab = (farmTab: typeof tab) => st.setUi(buyerId, { farmTab })

  return (
    <div className="farm-page">
      <div className="farm-banner">
        <FarmCover farm={farm} />
        <div className="farm-banner-text container">
          <div className="ar" dir="rtl">
            {farm.nameAr} · {farm.farmerAr}
          </div>
          <h1>
            {farm.name} {farm.verified && <span className="verified">✓</span>}
          </h1>
          <div>
            {farm.farmer} · {farm.area} · since {farm.founded}
          </div>
          <div className="row gap wrap">
            {farm.badges.map((b) => (
              <span key={b} className="chip chip-badge">
                {b}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="farm-bar">
        <div className="container farm-bar-inner">
          <nav className="tabs">
            {(
              [
                ['overview', 'Overview'],
                ['posts', `Posts (${posts.length})`],
                ['3d', '3D farm'],
                ['reviews', `Reviews (${reviews.length})`],
              ] as const
            ).map(([id, label]) => (
              <button key={id} className={cls(tab === id && 'on')} onClick={() => setTab(id)}>
                {label}
              </button>
            ))}
          </nav>
          <div className="farm-actions">
            <button className={cls('btn btn-sm', follow ? 'btn-ghost' : 'btn-primary')} onClick={() => st.toggleFollow(buyerId, farmId)}>
              {follow ? (follow.source === 'nfc' ? '✓ Following · token' : '✓ Following') : 'Follow'}
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => st.openChat(buyerId, farmId)}>
              <Icon name="chat" size={16} /> Message {farm.farmer.split(' ')[0]}
            </button>
          </div>
        </div>
      </div>

      <div className="container page">
        {farmId === 'oasis' && st.live.active && tab !== 'posts' && (
          <button className="live-banner" onClick={() => setTab('posts')}>
            <span className="rec-dot" /> Live now from the grove — watch with captions in {buyer.langLabel}
          </button>
        )}

        {tab === '3d' ? (
          <div className="farm-3d-full">
            <Suspense fallback={<p role="status">Loading grove…</p>}><Farm3D farmId={farmId} buyerId={buyerId} /></Suspense>
          </div>
        ) : (
          <div className="layout-side">
            <div className="stack">
              {tab === 'overview' && (
                <>
                  <section className="card about">
                    <strong>About the farm</strong>
                    <p>
                      {farm.farmer} has grown dates in {farm.area} since {farm.founded}. {farm.farmer.split(' ')[0]} posts by voice note on WhatsApp in Emirati Arabic; every post and
                      reply here is translated into {LANG_NAME[buyer.lang]}, and you can always hear or read the original.
                    </p>
                    <button className="three-d-teaser" onClick={() => setTab('3d')}>
                      <FarmCover farm={farm} />
                      <span>
                        <Icon name="cube" size={18} /> Walk through the farm in 3D — the palms show what’s ripe today
                      </span>
                    </button>
                  </section>
                  <RipenessJourney farmId={farmId} lang={buyer.lang} />
                  <div className="section-head">
                    <h2>Latest posts</h2>
                    <button className="link" onClick={() => setTab('posts')}>
                      All posts →
                    </button>
                  </div>
                  {latest.map((u) => (
                    <PostCard key={u.id} u={u} lang={buyer.lang} buyerId={buyerId} />
                  ))}
                  <section className="card">
                    <strong>Season calendar</strong>
                    <SeasonCalendar farm={farm} />
                  </section>
                </>
              )}
              {tab === 'posts' && <PostsTab farmId={farmId} buyerId={buyerId} />}
              {tab === 'reviews' && (
                <section className="stack">
                  {reviews.map((r) => (
                    <div key={r.id} className="review card">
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
            <aside className="stack sidebar sticky">
              <VarietyList farm={farm} buyerId={buyerId} />
              <AdoptCard farmId={farmId} buyerId={buyerId} />
              <TrustCard farm={farm} />
            </aside>
          </div>
        )}
      </div>
    </div>
  )
}

function VarietyList({ farm, buyerId }: { farm: Farm; buyerId: string }) {
  const st = useStore()
  const buyer = useBuyer(buyerId)
  const follow = st.follows.find((f) => f.buyerId === buyerId && f.farmId === farm.id)
  return (
    <section className="card">
      <div className="row between">
        <strong>Varieties</strong>
        <span className="small muted">🔔 notify me when ripe</span>
      </div>
      {farm.varieties.map((v) => {
        const s = st.status[`${farm.id}:${v}`]?.status ?? 'off_season'
        const u = latestUpdate(st, farm.id, v)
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
              onClick={() => st.toggleAlert(buyerId, farm.id, v)}
              title={alert ? 'You’ll be notified when ripe' : 'Notify me when ripe'}
            >
              <Icon name="bell" size={18} />
            </button>
          </div>
        )
      })}
    </section>
  )
}

function TrustCard({ farm }: { farm: Farm }) {
  const st = useStore()
  const reviews = st.reviews.filter((r) => r.farmId === farm.id)
  const avg = reviews.length ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : 0
  return (
    <section className="card">
      <strong>Trust</strong>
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
        <CalRow key={v} v={v} />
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
  function CalRow({ v }: { v: VarietyId }) {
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

// ---------------- orders ----------------

export function OrdersPage({ buyerId }: { buyerId: string }) {
  const st = useStore()
  const buyer = useBuyer(buyerId)
  const orders = st.orders.filter((o) => o.buyerId === buyerId).sort((a, b) => b.ts - a.ts)
  return (
    <div className="container page narrow">
      <h1 className="page-title">Orders</h1>
      {orders.length === 0 && (
        <div className="card empty">
          <strong>No orders yet.</strong>
          <p className="small muted">Open a chat with a farm and use “Request an order”. There’s no online payment: the farmer confirms and you pay at pickup.</p>
        </div>
      )}
      <div className="grid-2">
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
            {o.reviewed && <p className="small muted">Thanks — your review is on the farm’s page.</p>}
          </article>
        ))}
      </div>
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
