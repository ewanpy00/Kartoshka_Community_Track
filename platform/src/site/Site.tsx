import { useState } from 'react'
import { fmtTime, LANG_NAME } from '../data/i18n'
import { useStore } from '../store'
import { FarmerWhatsApp } from '../components/FarmerWhatsApp'
import { FarmStudio } from '../components/FarmStudio'
import { EngineBadge } from '../components/Interpreter'
import { CoopDashboard, ServerLog } from '../components/ServerPanel'
import { cls, Icon, Phone } from '../components/ui'
import { FarmPage, FarmsPage, HomePage, NotificationsMenu, PrototypeNote, TokenPage } from './Buyer'
import { PalmPage } from './PalmPage'
import { startFilm } from '../film/playback'
import { Film } from '../film/Film'
import { DemoGate } from './DemoGate'
import { go, navigate, parse, useRouteSync, useSite } from './router'

const STEPS = [
  'Header → Demo film: about a minute and a half of one year, the farmer’s WhatsApp and the buyer’s phone side by side.',
  'Farm page → Adopt a palm: pick a variety and ask Salem. In Farmer’s WhatsApp Salem taps ✅ and the palm gets its number; open it to follow its stage and choose how to collect the dates.',
  'In Farmer’s WhatsApp, 🎤 → Voice commands: “tell the followers …” becomes a post for every follower, in their language.',
  'Open /#/t/oasis: the QR code takes a visitor directly to the family page. Follow the farm.',
  'Farms I follow brings together updates from followed families. Use the farm chips to focus on one family.',
  'Open a harvest. Read the same update in the detail view, or choose “See in the farm”.',
  'In the illustrated grove, select a palm to open the same harvest card. Back to page returns to the buyer flow.',
  'In Farmer’s WhatsApp, send a demo harvest note. Its update appears in the followed farm’s feed.',
  'Use the profile menu to switch demo reader languages. Explore helps discover other families.',
  'This browser demo uses illustrative data. Saved real WhatsApp records still need a separate approved-publication connection.',
]

const NAV = [
  ['home', 'palm', 'Farms I follow'],
  ['explore', 'search', 'Explore'],
] as const

export function Site() {
  useRouteSync()
  const st = useStore()
  const site = useSite()
  const buyerId = st.activeBuyerId
  const buyer = st.buyers.find((b) => b.id === buyerId)!
  const ui = st.ui[buyerId]
  const [menu, setMenu] = useState<'none' | 'bell' | 'me'>('none')
  const unread = st.notifications.filter((n) => n.buyerId === buyerId && !n.read).length
  const isBuyer = site.section === 'buyer'
  const active = (screen: string) => isBuyer && ui.screen === screen
  // every visit and every reload starts with the offer to play the demo film
  const [gate, setGate] = useState(() => parse(window.location.hash.replace(/^#/, '') || '/').section !== 'film')

  if (site.section === 'film') return <Film />

  return (
    <div className={cls('site journey-site', site.consoleOpen && 'console-open')}>
      {gate && <DemoGate onClose={() => setGate(false)} />}
      <header className="site-header">
        <div className="site-header-inner">
          <button className="site-logo" onClick={() => go({ screen: 'home' })}>
            <Icon name="palm" size={26} />
            <span>Nakhlati</span>
            <em>نخلتي</em>
          </button>
          <nav className="site-nav" aria-label="Main navigation">
            {NAV.map(([screen, icon, label]) => (
              <button
                key={screen}
                className={cls(active(screen) && 'on')}
                aria-current={active(screen) ? 'page' : undefined}
                onClick={() => go({ screen })}
              >
                <Icon name={icon} size={18} />
                <span>{label}</span>
              </button>
            ))}
          </nav>
          <div className="site-actions">
            <button className="nav-link hide-sm film-link" onClick={startFilm} title="The demo: one year, from the farmer’s and the buyer’s side">
              <Icon name="play" size={14} /> Demo film
            </button>
            <div className="menu-anchor">
              <button
                className="icon-btn"
                aria-label="Notifications"
                onClick={() => {
                  setMenu(menu === 'bell' ? 'none' : 'bell')
                  if (menu !== 'bell') setTimeout(() => st.markRead(buyerId), 1200)
                }}
              >
                <Icon name="bell" />
                {unread > 0 && <span className="badge">{unread}</span>}
              </button>
              {menu === 'bell' && <NotificationsMenu buyerId={buyerId} onClose={() => setMenu('none')} />}
            </div>
            <div className="menu-anchor">
              <button className="me" onClick={() => setMenu(menu === 'me' ? 'none' : 'me')}>
                <span className="avatar avatar-sm">{buyer.name[0]}</span>
                <span>
                  {buyer.name} <span className="muted">· {buyer.langLabel}</span>
                </span>
                <span className="caret">▾</span>
              </button>
              {menu === 'me' && (
                <>
                  <div className="menu-backdrop" onClick={() => setMenu('none')} />
                  <div className="menu me-menu">
                    <div className="small muted">Reading language · demo profiles</div>
                    {st.buyers.map((b) => (
                      <button
                        key={b.id}
                        className={cls('me-item', b.id === buyerId && 'on')}
                        onClick={() => {
                          st.setActiveBuyer(b.id)
                          setMenu('none')
                        }}
                      >
                        <span className="avatar avatar-sm">{b.name[0]}</span>
                        <span className="grow">
                          <strong>{b.name}</strong>
                          <span className="small muted">
                            {' '}
                            · {b.city} · reads in {LANG_NAME[b.lang]}
                          </span>
                        </span>
                        {b.id === buyerId && '✓'}
                      </button>
                    ))}
                    <hr />
                    <button className="me-item" onClick={() => (navigate('/studio'), setMenu('none'))}>
                      🌴 Farm Studio <span className="small muted">· Salem, the farmer</span>
                    </button>
                    <button className="me-item" onClick={() => (navigate('/coop'), setMenu('none'))}>
                      📊 Co-op dashboard
                    </button>
                  </div>
                </>
              )}
            </div>
            <button
              className={cls('btn btn-sm demo-btn', site.consoleOpen ? 'btn-primary' : 'btn-ghost')}
              onClick={() => useSite.setState({ consoleOpen: !site.consoleOpen })}
              title="Farmer’s WhatsApp, server log and walkthrough"
            >
              Demo
            </button>
          </div>
        </div>
      </header>

      <main className="site-main" key={buyerId}>
        {site.section === 'token' && <TokenPage farmId={site.tokenFarm} />}
        {site.section === 'studio' && (
          <div className="container page studio-page">
            <div className="studio-intro">
              <h1 className="page-title">Farm Studio</h1>
              <p className="small muted">
                The farmer’s own page. Salem opens it from a link the WhatsApp bot sends — big buttons, Arabic first, voice instead of
                typing.
              </p>
            </div>
            <FarmStudio />
          </div>
        )}
        {site.section === 'coop' && (
          <div className="coop-page">
            <CoopDashboard />
          </div>
        )}
        {isBuyer && ui.screen === 'home' && <HomePage buyerId={buyerId} />}
        {isBuyer && ['feed', 'chats', 'orders'].includes(ui.screen) && <HomePage buyerId={buyerId} />}
        {isBuyer && ui.screen === 'explore' && <FarmsPage buyerId={buyerId} />}
        {isBuyer && ui.screen === 'farm' && <FarmPage buyerId={buyerId} farmId={ui.farmId} />}
        {isBuyer && ui.screen === 'palm' && <PalmPage buyerId={buyerId} farmId={ui.farmId} />}
      </main>

      <footer className="journey-footer container">
        <strong>Nakhlati · نخلتي</strong>
        <span>A connection that grows beyond the season.</span>
        <PrototypeNote />
      </footer>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {NAV.map(([screen, icon, label]) => (
          <button
            key={screen}
            className={cls(active(screen) && 'on')}
            aria-current={active(screen) ? 'page' : undefined}
            onClick={() => go({ screen })}
          >
            <Icon name={icon} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {site.consoleOpen && <DemoConsole />}
    </div>
  )
}

/** Everything that is not part of the website itself: the farmer's phone and the server. */
function DemoConsole() {
  const st = useStore()
  const site = useSite()
  const tab = site.consoleTab
  return (
    <aside className="console">
      <div className="console-head">
        <strong>Demo console</strong>
        <EngineBadge />
        <button className="icon-btn" onClick={() => useSite.setState({ consoleOpen: false })} aria-label="Close">
          ✕
        </button>
      </div>
      <div className="console-tools">
        <div className="seg">
          {(
            [
              ['wa', 'Farmer’s WhatsApp'],
              ['log', 'Server'],
              ['guide', 'Walkthrough'],
            ] as const
          ).map(([id, label]) => (
            <button key={id} className={cls(tab === id && 'on')} onClick={() => useSite.setState({ consoleTab: id })}>
              {label}
            </button>
          ))}
        </div>
        <button className="btn btn-ghost btn-sm" onClick={st.skipDay} title="Move the clock forward one day">
          ⏩ +24 h
        </button>
        <button className="btn btn-ghost btn-sm" onClick={st.reset}>
          Reset
        </button>
      </div>
      <div className="console-body">
        {tab === 'wa' && (
          <Phone
            time={fmtTime(st.now)}
            tone="wa"
            label={
              <>
                <strong>Salem’s WhatsApp</strong> · the farmer never leaves WhatsApp
              </>
            }
          >
            <FarmerWhatsApp />
          </Phone>
        )}
        {tab === 'log' && <ServerLog />}
        {tab === 'guide' && (
          <ol className="guide">
            {STEPS.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        )}
      </div>
    </aside>
  )
}
