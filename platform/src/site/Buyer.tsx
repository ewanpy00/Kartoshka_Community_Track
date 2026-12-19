import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { FARM_IMAGES } from '../data/farm-images'
import { dirOf, fmtDate, LANG_NAME, tr, VARIETY } from '../data/i18n'
import type { Farm, HarvestUpdate, VarietyId } from '../data/types'
import { latestUpdate, useStore, type Store } from '../store'
import { cls, Icon } from '../components/ui'
import { AdoptInvite, MyPalm } from '../components/AdoptPalm'
import type { Clip } from '../components/UpdateAudio'
import { HarvestCard, HarvestDialog } from './HarvestCard'
import { go, useSite } from './router'

const Farm3D = lazy(() => import('../components/Farm3D').then((module) => ({ default: module.Farm3D })))
export const farmById = (store: Store, id: string) => store.farms.find((farm) => farm.id === id)!
const useBuyer = (id: string) => useStore((store) => store.buyers.find((buyer) => buyer.id === id)!)
const toFarm = (farmId: string) => go({ screen: 'farm', farmId, farmTab: 'overview' })

export function FarmCover({ farm, className }: { farm: Farm; className?: string }) {
  return <img src={FARM_IMAGES[farm.id] ?? '/img/date-farm.jpg'} alt="" className={className} style={{ objectPosition: 'center 55%' }} />
}
class TourBoundary extends Component<{ children: ReactNode; onClose: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <div className="tour-fallback" role="alert">
        <p>The illustrated farm couldn’t load. You can still read every harvest update.</p>
        <button className="btn btn-primary" onClick={this.props.onClose}>
          Back to updates
        </button>
      </div>
    ) : (
      this.props.children
    )
  }
}

/** All entry points open the same update and the same optional tour. */
function useHarvestActions(buyerId: string, preview?: { updateId: string; audio: Clip }) {
  const store = useStore()
  const buyer = useBuyer(buyerId)
  const [detail, setDetail] = useState<HarvestUpdate | null>(null)
  const [tour, setTour] = useState<{
    farmId: string
    variety?: VarietyId
  } | null>(null)
  useEffect(() => {
    const close = () => {
      setDetail(null)
      setTour(null)
    }
    window.addEventListener('hashchange', close)
    return () => window.removeEventListener('hashchange', close)
  }, [])
  const explore = (farmId: string, variety?: VarietyId) => {
    setDetail(null)
    setTour({ farmId, variety })
  }
  const historical = (update: HarvestUpdate) =>
    !!update.summary && latestUpdate(store, update.farmId, update.summary.variety)?.id !== update.id
  const card = (update: HarvestUpdate, expanded = false) => (
    <HarvestCard
      key={update.id}
      update={update}
      farm={farmById(store, update.farmId)}
      lang={buyer.lang}
      expanded={expanded}
      historical={historical(update)}
      previewAudio={preview?.updateId === update.id ? preview.audio : undefined}
      onOpen={() => {
        setTour(null)
        setDetail(update)
      }}
      onFarm={() => {
        setTour(null)
        setDetail(null)
        toFarm(update.farmId)
      }}
      onExplore={update.summary && !historical(update) ? () => explore(update.farmId, update.summary!.variety) : undefined}
    />
  )
  return {
    card,
    open: (update: HarvestUpdate) => {
      setTour(null)
      setDetail(update)
    },
    explore,
    overlays: (
      <>
        {detail && (
          <HarvestDialog
            update={detail}
            farm={farmById(store, detail.farmId)}
            lang={buyer.lang}
            historical={historical(detail)}
            onClose={() => setDetail(null)}
            onFarm={() => {
              setDetail(null)
              toFarm(detail.farmId)
            }}
            onExplore={detail.summary && !historical(detail) ? () => explore(detail.farmId, detail.summary!.variety) : undefined}
          />
        )}
        {tour && (
          <TourBoundary key={tour.farmId} onClose={() => setTour(null)}>
            <Suspense
              fallback={
                <div className="tour-fallback" role="status">
                  <p>Opening the grove…</p>
                  <button className="btn btn-ghost" onClick={() => setTour(null)}>
                    Cancel
                  </button>
                </div>
              }
            >
              <Farm3D
                farmId={tour.farmId}
                buyerId={buyerId}
                initialVariety={tour.variety}
                onClose={() => setTour(null)}
                renderUpdate={(update) => card(update, true)}
              />
            </Suspense>
          </TourBoundary>
        )}
      </>
    ),
  }
}

export function HomePage({ buyerId, previewFarmId, previewUpdateId, previewAudio }: { buyerId: string; previewFarmId?: string; previewUpdateId?: string; previewAudio?: Clip }) {
  const store = useStore()
  const buyer = useBuyer(buyerId)
  const [selected, setSelected] = useState('all')
  const actions = useHarvestActions(buyerId, previewAudio && previewUpdateId ? { updateId: previewUpdateId, audio: previewAudio } : undefined)
  const farms = store.farms.filter((farm) => farm.id === previewFarmId || store.follows.some((follow) => follow.buyerId === buyerId && follow.farmId === farm.id))
  const selectedFarm = farms.some((farm) => farm.id === selected) ? selected : 'all'
  const updates = store.updates
    .filter((update) => (!previewUpdateId || update.id === previewUpdateId) && farms.some((farm) => farm.id === update.farmId) && (selectedFarm === 'all' || update.farmId === selectedFarm))
    .sort((a, b) => b.ts - a.ts)
  const myPalms = store.adoptions.filter((item) => item.buyerId === buyerId && item.status !== 'declined')
  const suggestions = store.farms.filter((farm) => !farms.some((followed) => followed.id === farm.id))
  return (
    <div className="journey-page">
      <section className="journey-intro container">
        <div>
          <span className="eyebrow">Stay close, wherever you are</span>
          <h1>
            Farms you follow.
            <br />
            <em>Their stories. Your season.</em>
          </h1>
          <p>Fresh news from the families you’ve met, in {LANG_NAME[buyer.lang]}. A connection that lasts beyond the festival.</p>
        </div>
        <div className="intro-palm" aria-hidden="true">
          <Icon name="palm" size={116} />
          <span>
            From Al Dhafra,
            <br />
            with care.
          </span>
        </div>
      </section>
      <div className="container journey-layout">
        <section className="journey-feed" aria-label="Updates from followed farms">
          {myPalms.length > 0 && (
            <section className="my-palm-stories" aria-label="Your palm stories">
              <span className="eyebrow">Your palm</span>
              {myPalms.map((palm) => (
                <button
                  key={palm.farmId}
                  className="my-palm-shortcut"
                  onClick={() => (palm.status === 'approved' ? go({ screen: 'palm', farmId: palm.farmId }) : toFarm(palm.farmId))}
                >
                  <span className="family-avatar">
                    <Icon name="palm" size={23} />
                  </span>
                  <span>
                    <strong>
                      {tr(VARIETY[palm.variety], buyer.lang)} · {palm.palm ? `Palm #${palm.palm}` : 'waiting for a yes'}
                    </strong>
                    <small>
                      {farmById(store, palm.farmId).name} · {palm.status === 'approved' ? 'Visit your palm' : `${farmById(store, palm.farmId).farmer.split(' ')[0]} answers on WhatsApp`}
                    </small>
                  </span>
                  <span aria-hidden="true">↗</span>
                </button>
              ))}
            </section>
          )}
          {farms.length > 0 ? (
            <>
              <div className="farm-filter" role="group" aria-label="Filter your farms">
                <button
                  className={cls('farm-filter-chip', selectedFarm === 'all' && 'on')}
                  aria-pressed={selectedFarm === 'all'}
                  onClick={() => setSelected('all')}
                >
                  All followed farms
                </button>
                {farms.map((farm) => (
                  <button
                    key={farm.id}
                    className={cls('farm-filter-chip', selectedFarm === farm.id && 'on')}
                    aria-pressed={selectedFarm === farm.id}
                    onClick={() => setSelected(farm.id)}
                  >
                    {farm.name}
                  </button>
                ))}
              </div>
              <div className="section-head">
                <h2>Updates from followed farms</h2>
                <span className="small muted">Latest first</span>
              </div>
              {selectedFarm !== 'all' && (
                <button className="link" onClick={() => toFarm(selectedFarm)}>
                  Meet the family at {farmById(store, selectedFarm).name} →
                </button>
              )}
              <div className="harvest-stream">{updates.map((update) => actions.card(update))}</div>
              {updates.length === 0 && (
                <div className="journey-empty">
                  <Icon name="palm" size={32} />
                  <h3>A little patience. Good things grow.</h3>
                  <p>You’re following this family. Their next published update will appear here.</p>
                  <button className="link" onClick={() => toFarm(selectedFarm)}>
                    Visit the farm →
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="journey-empty">
              <Icon name="palm" size={40} />
              <h2>Every connection starts with a family.</h2>
              <p>
                Follow a farm to keep its harvests and stories here. If you scanned a stall’s QR code, you’ll land straight on that family’s
                page.
              </p>
              <button className="btn btn-primary" onClick={() => go({ screen: 'explore' })}>
                Find your first farm →
              </button>
            </div>
          )}
        </section>
        <aside className="journey-aside">
          <div className="aside-note">
            <span className="eyebrow">A place, a family, a story</span>
            <h2>More than a harvest.</h2>
            <p>Meet the people who grow it. Follow their season. Step into an illustrated grove when you want to feel a little closer.</p>
          </div>
          {farms.length > 0 && (
            <section>
              <h3>Families you follow</h3>
              {farms.map((farm) => (
                <button className="family-link" key={farm.id} onClick={() => toFarm(farm.id)}>
                  <span className="family-avatar">
                    <Icon name="palm" size={22} />
                  </span>
                  <span>
                    <strong>{farm.name}</strong>
                    <small>{farm.farmer}</small>
                  </span>
                  <span aria-hidden="true">↗</span>
                </button>
              ))}
            </section>
          )}
        </aside>
      </div>
      {suggestions.length > 0 && (
        <section className="container discover-section">
          <div className="section-head">
            <div>
              <span className="eyebrow">There’s more to Al Dhafra</span>
              <h2>Meet another family</h2>
            </div>
            <button className="link" onClick={() => go({ screen: 'explore' })}>
              Explore all →
            </button>
          </div>
          <div className="family-grid">
            {suggestions.slice(0, 3).map((farm) => (
              <FarmCard key={farm.id} farm={farm} buyerId={buyerId} />
            ))}
          </div>
        </section>
      )}
      {actions.overlays}
    </div>
  )
}

export function FarmCard({ farm, buyerId }: { farm: Farm; buyerId: string }) {
  const store = useStore()
  const following = store.follows.some((follow) => follow.buyerId === buyerId && follow.farmId === farm.id)
  const count = farm.varieties.filter((variety) => store.status[`${farm.id}:${variety}`]?.status === 'ready').length
  return (
    <article className="family-card">
      <button className="family-cover" onClick={() => toFarm(farm.id)} aria-label={`Meet the family at ${farm.name}`}>
        <FarmCover farm={farm} />
        <span>{farm.area}</span>
      </button>
      <div className="family-card-body">
        <small className="eyebrow">{farm.farmer}</small>
        <button className="family-name" onClick={() => toFarm(farm.id)}>
          <h3>
            {farm.name} <span aria-hidden="true">↗</span>
          </h3>
        </button>
        <p>{count ? `${count} date ${count === 1 ? 'variety' : 'varieties'} reported ready` : 'Follow the next chapter of their season'}</p>
        <button
          className={cls('btn', following ? 'btn-ghost' : 'btn-primary')}
          aria-pressed={following}
          onClick={() => store.toggleFollow(buyerId, farm.id)}
        >
          {following ? '✓ Following' : 'Follow farm'}
        </button>
      </div>
    </article>
  )
}

export function FarmsPage({ buyerId }: { buyerId: string }) {
  const store = useStore()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'ready' | 'following'>('all')
  const buyer = useBuyer(buyerId)
  const search = query.trim().toLocaleLowerCase()
  const farms = store.farms.filter((farm) => {
    const match = [
      farm.name,
      farm.nameAr,
      farm.farmer,
      farm.farmerAr,
      farm.area,
      ...farm.varieties.flatMap((variety) => Object.values(VARIETY[variety])),
    ]
      .join(' ')
      .toLocaleLowerCase()
      .includes(search)
    return (
      match &&
      (filter !== 'ready' || farm.varieties.some((variety) => store.status[`${farm.id}:${variety}`]?.status === 'ready')) &&
      (filter !== 'following' || store.follows.some((follow) => follow.buyerId === buyerId && follow.farmId === farm.id))
    )
  })
  return (
    <div className="container journey-page explore-page">
      <header className="explore-intro">
        <span className="eyebrow">Rooted in Al Dhafra</span>
        <h1>
          Find a farm.
          <br />
          <em>Meet the family.</em>
        </h1>
        <p>Start with a familiar name, a favourite variety, or somewhere new.</p>
      </header>
      <label className="journey-search">
        <Icon name="search" />
        <span className="sr-only">Search farms, families or date varieties</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search a farm, family or variety…"
          dir="auto"
        />
        {query && (
          <button aria-label="Clear search" onClick={() => setQuery('')}>
            ×
          </button>
        )}
      </label>
      <div className="farm-filter" role="group" aria-label="Explore filters">
        {(['all', 'ready', 'following'] as const).map((value) => (
          <button
            key={value}
            className={cls('farm-filter-chip', filter === value && 'on')}
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            {
              {
                all: 'All farms',
                ready: 'Harvests ready',
                following: 'Following',
              }[value]
            }
          </button>
        ))}
      </div>
      <div className="section-head">
        <h2>{search ? 'Your matches' : 'Families of the oasis'}</h2>
        <span className="small muted" role="status">
          {farms.length} {farms.length === 1 ? 'farm' : 'farms'}
        </span>
      </div>
      <div className="family-grid">
        {farms.map((farm) => (
          <FarmCard key={farm.id} farm={farm} buyerId={buyerId} />
        ))}
      </div>
      {!farms.length && (
        <div className="journey-empty">
          <h3>No farms match yet.</h3>
          <p>Try another name or variety, or clear your filters.</p>
          <button
            className="btn btn-ghost"
            onClick={() => {
              setQuery('')
              setFilter('all')
            }}
          >
            Show all farms
          </button>
        </div>
      )}
      <p className="small muted">Read family updates in {LANG_NAME[buyer.lang]}. Choose your language from the profile menu.</p>
    </div>
  )
}

export function FarmPage({ buyerId, farmId, previewFollowed = false }: { buyerId: string; farmId: string; previewFollowed?: boolean }) {
  const store = useStore()
  const farm = store.farms.find((item) => item.id === farmId)
  const actions = useHarvestActions(buyerId)
  const tourSection = useRef<HTMLElement>(null)
  const palmSection = useRef<HTMLElement>(null)
  const legacyTour = store.ui[buyerId].farmTab === '3d'
  useEffect(() => {
    if (legacyTour) tourSection.current?.scrollIntoView({ behavior: 'smooth' })
  }, [legacyTour])
  if (!farm)
    return (
      <div className="container journey-empty">
        <h1>We couldn’t find that farm.</h1>
        <button className="btn btn-primary" onClick={() => go({ screen: 'explore' })}>
          Explore farms
        </button>
      </div>
    )
  const following = previewFollowed || store.follows.some((follow) => follow.buyerId === buyerId && follow.farmId === farmId)
  const mine = store.adoptions.find((item) => item.buyerId === buyerId && item.farmId === farmId)
  const updates = store.updates.filter((update) => update.farmId === farmId).sort((a, b) => b.ts - a.ts)
  const harvests = farm.varieties
    .map((variety) => latestUpdate(store, farmId, variety))
    .filter((update): update is HarvestUpdate => !!update)
  const distinct = [...new Map(harvests.map((update) => [update.id, update])).values()]
  const available = distinct.filter((update) => update.summary?.status === 'ready')
  const upcoming = distinct.filter((update) => update.summary?.status === 'ripening')
  const earlier = updates.slice(1)
  return (
    <div className="journey-farm">
      <header className="family-hero">
        <FarmCover farm={farm} />
        <div className="container family-hero-content">
          <button className="family-back" onClick={() => go({ screen: 'home' })}>
            ← Farms I follow
          </button>
          <span className="eyebrow">{farm.area} · A family to follow</span>
          <h1>{farm.name}</h1>
          <p className="ar" dir="rtl">
            {farm.nameAr} · {farm.farmerAr}
          </p>
          <p>
            {farm.farmer} grows dates in {farm.area}. Follow the family for harvest news, in your language.
          </p>
          {/* the three things a visitor comes for, on the farm's own frame */}
          <div className="family-hero-actions">
            <button
              className={cls('btn btn-lg', following ? 'btn-on-dark' : 'btn-primary')}
              aria-pressed={following}
              onClick={() => store.toggleFollow(buyerId, farmId)}
            >
              {following ? '✓ Following' : 'Follow farm +'}
            </button>
            <button
              className="btn btn-lg btn-on-dark"
              onClick={() =>
                mine?.status === 'approved' ? go({ screen: 'palm', farmId }) : palmSection.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
            >
              <Icon name="palm" size={18} />
              {mine?.status === 'approved' && mine.palm ? `Your palm #${mine.palm}` : mine?.status === 'pending' ? 'Palm requested' : 'Adopt a palm'}
            </button>
            <button className="btn btn-lg btn-on-dark" onClick={() => actions.explore(farmId)}>
              <Icon name="cube" size={18} /> Walk the farm in 3D
            </button>
          </div>
        </div>
      </header>
      <div className="container family-sections">
        <section ref={palmSection} className="family-palm" aria-label="Adopt a palm">
          {mine ? <MyPalm farm={farm} adoption={mine} buyerId={buyerId} /> : <AdoptInvite farm={farm} buyerId={buyerId} />}
        </section>
        <section className="family-latest">
          <div className="section-head">
            <div>
              <span className="eyebrow">Straight from the family</span>
              <h2>The latest from {farm.farmer.split(' ')[0]}</h2>
            </div>
          </div>
          {updates[0] ? (
            actions.card(updates[0])
          ) : (
            <div className="journey-empty">
              <h3>The season’s story starts here.</h3>
              <p>Follow the farm for its first update.</p>
            </div>
          )}
        </section>
        <section>
          <div className="section-head">
            <div>
              <span className="eyebrow">What’s growing</span>
              <h2>The family’s harvest</h2>
            </div>
          </div>
          <h3 className="harvest-group-heading">
            <span className="availability-dot" /> Reported available
          </h3>
          <div className="harvest-grid">{available.map((update) => actions.card(update))}</div>
          {!available.length && (
            <p className="section-empty">No harvest is currently reported available. Follow the family to keep up with the season.</p>
          )}
          <h3 className="harvest-group-heading">
            <span className="availability-dot upcoming" /> Coming up
          </h3>
          <div className="harvest-grid">{upcoming.map((update) => actions.card(update))}</div>
          {!upcoming.length && <p className="section-empty">The family hasn’t announced an upcoming harvest yet.</p>}
        </section>
        <section ref={tourSection} className="grove-invitation">
          <FarmCover farm={farm} />
          <div>
            <span className="eyebrow">A little closer to the oasis</span>
            <h2>Step into the grove.</h2>
            <p>Take a quiet look around. Select a palm to read the family’s harvest update.</p>
            <button className="btn btn-primary" onClick={() => actions.explore(farmId)}>
              <Icon name="cube" size={18} /> Explore the illustrated farm
            </button>
            <small>An illustrative scene, not a map of this farm or its individual trees.</small>
          </div>
        </section>
        <section className="family-story">
          <span className="eyebrow">The people behind your harvest</span>
          <h2>Rooted here. Connected to you.</h2>
          <p>
            {farm.name} is part of {farm.area}’s farming community. {farm.farmer.split(' ')[0]} shares updates by voice, so you can follow
            the season in the family’s own words.
          </p>
          <p className="small muted">The original Arabic message stays available alongside each update.</p>
        </section>
        {earlier.length > 0 && (
          <details className="earlier-updates">
            <summary>
              Earlier updates <span>{earlier.length}</span>
            </summary>
            <div className="harvest-stream">{earlier.map((update) => actions.card(update))}</div>
          </details>
        )}
      </div>
      {actions.overlays}
    </div>
  )
}

/** A real QR link opens the family page directly, without a simulated extra tap or auto-follow. */
export function TokenPage({ farmId }: { farmId: string }) {
  const buyerId = useStore((store) => store.activeBuyerId)
  return <FarmPage farmId={farmId} buyerId={buyerId} />
}
export function NotificationsMenu({ buyerId, onClose }: { buyerId: string; onClose: () => void }) {
  const store = useStore()
  const buyer = useBuyer(buyerId)
  const list = store.notifications.filter((notification) => notification.buyerId === buyerId)
  return (
    <>
      <div className="menu-backdrop" onClick={onClose} />
      <div className="menu notif-menu">
        <strong>Updates from followed farms</strong>
        {!list.length && <p className="muted small">New farm updates will appear here.</p>}
        {list.map((notification) => (
          <button
            key={notification.id}
            className="notif"
            onClick={() => {
              toFarm(notification.farmId)
              onClose()
            }}
          >
            <strong>{farmById(store, notification.farmId).name}</strong>
            <span dir={dirOf(buyer.lang)}>{tr(notification.text, buyer.lang)}</span>
            <small>{fmtDate(notification.ts)}</small>
          </button>
        ))}
      </div>
    </>
  )
}

export function PrototypeNote() {
  return (
    <div className="prototype-note">
      Illustrative families & harvests · <button onClick={() => useSite.setState({ consoleOpen: true })}>Open demo tools</button>
    </div>
  )
}
