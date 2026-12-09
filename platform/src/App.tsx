import { useState } from 'react'
import { BuyerApp } from './components/BuyerApp'
import { FarmerWhatsApp } from './components/FarmerWhatsApp'
import { FarmStudio } from './components/FarmStudio'
import { EngineBadge } from './components/Interpreter'
import { CoopDashboard, ServerLog } from './components/ServerPanel'
import { cls, Icon, Phone } from './components/ui'
import { fmtDate, fmtTime } from './data/i18n'
import { useStore } from './store'

const STEPS = [
  'Anna taps the farm token at Liwa Festival and lands on the farm profile.',
  'Open “3D farm” and tap a palm row. Barhi glows: it’s ripe.',
  'Salem (right) taps 🎤 and sends the Khenaizi voice note. Omar gets an alert in Egyptian Arabic, Ravi a feed update in Hindi.',
  'As Omar, ask “How much per kilo?”. Salem gets it in Emirati Arabic and answers with one button.',
  'Ask questions as Anna and Omar, then have Salem reply without swiping: the bot asks who the reply is for.',
  'Request an order (bag icon in chat). Salem confirms on WhatsApp, the buyer marks it picked up and leaves a review.',
  'Press “+24 h”, ask again: the WhatsApp window is closed, so the bot uses a paid template.',
  'In a buyer chat, tap 🎤 → Speak (or Demo voice): the transcript and its Emirati Arabic translation appear while you talk.',
  'Switch the farmer to “Farm Studio” → Demo broadcast. As Omar, open Oasis Farm → Posts: live captions in Egyptian Arabic.',
  'Farm page → Overview → Adopt a palm. It gets a gold ring in the 3D farm; Salem sees the adoption in WhatsApp.',
]

export default function App() {
  const st = useStore()
  const [tab, setTab] = useState<'demo' | 'coop'>('demo')
  const [guide, setGuide] = useState(true)
  const [farmerView, setFarmerView] = useState<'wa' | 'studio'>('wa')
  const time = fmtTime(st.now)

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-brand">
          <Icon name="palm" size={26} />
          <div>
            <strong>Nakhlati</strong>
            <span>Interactive prototype · {fmtDate(st.now)} 2026, {time} in Liwa</span>
          </div>
        </div>
        <div className="seg">
          <button className={cls(tab === 'demo' && 'on')} onClick={() => setTab('demo')}>
            Live demo
          </button>
          <button className={cls(tab === 'coop' && 'on')} onClick={() => setTab('coop')}>
            Co-op dashboard
          </button>
        </div>
        <div className="topbar-actions">
          <EngineBadge />
          <button className="btn btn-ghost btn-sm" onClick={() => setGuide(!guide)}>
            {guide ? 'Hide' : 'Show'} walkthrough
          </button>
          <button className="btn btn-ghost btn-sm" onClick={st.skipDay} title="Move the clock forward one day">
            ⏩ +24 h
          </button>
          <button className="btn btn-ghost btn-sm" onClick={st.reset}>
            Reset demo
          </button>
        </div>
      </header>

      {tab === 'coop' ? (
        <CoopDashboard />
      ) : (
        <>
          {guide && (
            <ol className="guide">
              {STEPS.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          )}
          <div className="stage">
            <div className="col">
              <div className="buyer-switch">
                <span className="small muted">Buyer</span>
                {st.buyers.map((b) => (
                  <button key={b.id} className={cls(st.activeBuyerId === b.id && 'on')} onClick={() => st.setActiveBuyer(b.id)}>
                    {b.name} <span className="muted">· {b.langLabel}</span>
                  </button>
                ))}
              </div>
              <Phone
                time={time}
                label={
                  <>
                    <strong>Buyer app</strong> · {st.buyers.find((b) => b.id === st.activeBuyerId)!.city} · reads in{' '}
                    {st.buyers.find((b) => b.id === st.activeBuyerId)!.langLabel}
                  </>
                }
              >
                <BuyerApp key={st.activeBuyerId} buyerId={st.activeBuyerId} />
              </Phone>
            </div>
            <div className="col">
              <div className="buyer-switch">
                <span className="small muted">Farmer</span>
                <span className="small">Salem · عربي إماراتي</span>
                <button className={cls(farmerView === 'wa' && 'on')} onClick={() => setFarmerView('wa')}>
                  WhatsApp
                </button>
                <button className={cls(farmerView === 'studio' && 'on')} onClick={() => setFarmerView('studio')}>
                  Farm Studio
                </button>
              </div>
              <Phone
                time={time}
                tone="wa"
                label={
                  <>
                    {farmerView === 'wa' ? (
                      <>
                        <strong>Farmer’s WhatsApp</strong> · simulated, no app to install
                      </>
                    ) : (
                      <>
                        <strong>Farm Studio</strong> · a web page the bot links to, no install
                      </>
                    )}
                  </>
                }
              >
                {farmerView === 'wa' ? <FarmerWhatsApp /> : <FarmStudio />}
              </Phone>
            </div>
            <div className="col col-server">
              <ServerLog />
            </div>
          </div>
          <footer className="foot">
            Prototype. Data is simulated. Speech-to-text uses the browser’s Web Speech API (audio is processed by the browser vendor). Free text is
            translated live by Claude when the dev server has Anthropic credentials, otherwise by an offline demo phrasebook. Harvest fields come from a
            rule-based extractor.
          </footer>
        </>
      )}
    </div>
  )
}
