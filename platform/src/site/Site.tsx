import { useState } from 'react'
import { fmtDate, fmtTime, LANG_NAME } from '../data/i18n'
import { useStore } from '../store'
import { FarmerWhatsApp } from '../components/FarmerWhatsApp'
import { FarmStudio } from '../components/FarmStudio'
import { EngineBadge } from '../components/Interpreter'
import { CoopDashboard, ServerLog } from '../components/ServerPanel'
import { cls, Icon, Phone } from '../components/ui'
import { FarmPage, FarmsPage, FeedPage, HomePage, NotificationsMenu, OrdersPage, TokenPage } from './Buyer'
import { MessagesPage } from './Messages'
import { PalmPage } from './PalmPage'
import { Film } from '../film/Film'
import { DemoGate } from './DemoGate'
import { go, navigate, parse, useRouteSync, useSite } from './router'

const STEPS = [
  'Header → Demo film: two minutes of one year, the farmer’s WhatsApp and the buyer’s phone side by side.',
  'In the demo console (right), Salem taps 🎤 → Voice commands: post an offer, go live, pin a post or “tell Anna …”. The assistant turns the Arabic into a post, a broadcast or a reply to one buyer.',
  'Open nakhlati/#/t/oasis (“I tapped a token”) and tap the token: Anna follows Oasis Farm and lands on its page.',
  'Farm page → Adopt a palm: pick Barhi and ask Salem. In this console Salem taps ✅ on WhatsApp and the palm gets its number.',
  'Open your palm: Barhi is rutab, so a box with your 5 kg stands at its foot. Choose pickup at the farm, the festival booth or delivery; Salem is told on WhatsApp.',
  'In the demo console (right), Salem taps 🎤 on WhatsApp and sends the Khenaizi voice note. Switch to Omar: alert in Egyptian Arabic; Ravi: feed post in Hindi.',
  'As Omar: Messages → “How much per kilo?”. Salem gets it in Emirati Arabic and answers with one button.',
  'Ask as Anna and Omar, then let Salem reply without swiping: the bot asks who the reply is for.',
  'Chat → “Request an order”. Salem confirms on WhatsApp; in Orders mark it picked up and leave a review.',
  'Console → “+24 h”, ask again: the WhatsApp window is closed, so the bot uses a paid template.',
  'In a chat press 🎤 → Speak (or Demo voice): transcript and Emirati Arabic translation appear while you talk.',
  'For farmers → Farm Studio → Demo broadcast. As Omar open Oasis Farm → Posts: live captions in Egyptian Arabic.',
  'Switch to Ravi and adopt a Khalas palm (Oasis Farm). In Farm Studio tap its stage on the ripeness board: kimri → khalal → rutab. The palm page and the buyer’s alerts follow each tap.',
]

const NAV = [
  ['home', 'palm', 'Home'],
  ['explore', 'search', 'Farms'],
  ['feed', 'feed', 'Feed'],
  ['chats', 'chat', 'Messages'],
  ['orders', 'bag', 'Orders'],
] as const

export function Site() {
  useRouteSync()
  const st = useStore()
  const site = useSite()
  const buyerId = st.activeBuyerId
  const buyer = st.buyers.find((b) => b.id === buyerId)!
  const ui = st.ui[buyerId]
  const [menu, setMenu] = useState<'none' | 'bell' | 'me'>('none')
  // every visit and every reload starts with the offer to play the demo film
  const [gate, setGate] = useState(() => parse(window.location.hash.replace(/^#/, '') || '/').section !== 'film')
  const unread = st.notifications.filter((n) => n.buyerId === buyerId && !n.read).length
  const isBuyer = site.section === 'buyer'
  const active = (screen: string) => isBuyer && ui.screen === screen

  if (site.section === 'film') return <Film />

  return (
    <div className={cls('site', site.consoleOpen && 'console-open')}>
      {gate && <DemoGate onClose={() => setGate(false)} />}
      <header className="site-header">
        <div className="site-header-inner">
          <button className="site-logo" onClick={() => go({ screen: 'home' })}>
            <Icon name="palm" size={26} />
            <span>Nakhlati</span>
            <em>نخلتي</em>
          </button>
          <nav className="site-nav">
            {NAV.map(([screen, icon, label]) => (
              <button key={screen} className={cls(active(screen) && 'on')} onClick={() => go({ screen })}>
                <Icon name={icon} size={18} />
                <span>{label}</span>
              </button>
            ))}
          </nav>
          <div className="site-actions">
            <button className="nav-link hide-sm film-link" onClick={() => navigate('/film')} title="A 70-second film of one year, from the farmer’s and the buyer’s side">
              <Icon name="play" size={14} /> Demo film
            </button>
            <button className={cls('nav-link', site.section === 'studio' && 'on')} onClick={() => navigate('/studio')}>
              For farmers
            </button>
            <button className={cls('nav-link hide-sm', site.section === 'coop' && 'on')} onClick={() => navigate('/coop')}>
              Co-op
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
                <span className="hide-sm">
                  {buyer.name} <span className="muted">· {buyer.langLabel}</span>
                </span>
                <span className="caret">▾</span>
              </button>
              {menu === 'me' && (
                <>
                  <div className="menu-backdrop" onClick={() => setMenu('none')} />
                  <div className="menu me-menu">
                    <div className="small muted">Demo personas — switch who is browsing</div>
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
                The farmer’s own page. Salem opens it from a link the WhatsApp bot sends — big buttons, Arabic first, voice instead of typing.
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
        {isBuyer && ui.screen === 'feed' && <FeedPage buyerId={buyerId} />}
        {isBuyer && ui.screen === 'explore' && <FarmsPage buyerId={buyerId} />}
        {isBuyer && ui.screen === 'farm' && <FarmPage buyerId={buyerId} farmId={ui.farmId} />}
        {isBuyer && ui.screen === 'chats' && <MessagesPage buyerId={buyerId} />}
        {isBuyer && ui.screen === 'orders' && <OrdersPage buyerId={buyerId} />}
        {isBuyer && ui.screen === 'palm' && <PalmPage buyerId={buyerId} farmId={ui.farmId} />}
      </main>

      {!(isBuyer && ui.screen === 'chats') && site.section !== 'token' && (
        <footer className="site-footer">
          <div className="container row between wrap gap">
            <div>
              <strong>Nakhlati</strong> · dates from the farms of Al Dhafra, in your language
            </div>
            <div className="small muted">
              Prototype · {fmtDate(st.now)} 2026, {fmtTime(st.now)} in Liwa · simulated data, browser speech-to-text, Claude translation when the server has
              credentials
            </div>
          </div>
        </footer>
      )}

      <nav className="mobile-nav">
        {NAV.map(([screen, icon, label]) => (
          <button key={screen} className={cls(active(screen) && 'on')} onClick={() => go({ screen })}>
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
