/**
 * The buyer's own palm, at #/palm/<farm>. The palm stands in the middle of the
 * page and everything else sits around it:
 *
 *   top      the stage, in words
 *   left     the season track and a few facts (share, season, since, farm)
 *   right    the farmer's latest update about the palm, and its diary
 *   bottom   once the harvest is ready (rutab or tamr), how to collect it
 *
 * When the dates are ready a box with the buyer's share appears at the palm's
 * foot. "Play the season" shows every stage in turn, as a preview; the palm
 * then returns to today.
 */
import { useEffect, useState } from 'react'
import { AdoptInvite, MY_PALM_ID, NoteQuote, PalmArt, PalmDiary, PICKUP_LABEL, seasonOf, StageTrack } from '../components/AdoptPalm'
import { cls, Icon, Txt, Voice } from '../components/ui'
import { fmtDate, tr, VARIETY, VARIETY_INFO } from '../data/i18n'
import { harvestReady, latestAbout, palmPhase, PHASE_NAME, PHASE_TITLE, phaseSub, type PalmPhase } from '../data/palm'
import type { Adoption, City, Farm, PickupMethod } from '../data/types'
import { CITY_EN, useStore } from '../store'
import { go, useSite } from './router'

const SEASON: PalmPhase[] = ['kimri', 'khalal', 'rutab', 'tamr', 'harvested']
const STEP_MS = 3200

export function PalmPage({ buyerId, farmId, previewAdoption }: { buyerId: string; farmId: string; previewAdoption?: Adoption }) {
  const st = useStore()
  const farm = st.farms.find((f) => f.id === farmId)
  const buyer = st.buyers.find((b) => b.id === buyerId)!
  const adoption = previewAdoption ?? st.adoptions.find((a) => a.buyerId === buyerId && a.farmId === farmId)
  const [step, setStep] = useState<number | null>(null)

  // Walk through the season, one stage every few seconds, then back to today.
  useEffect(() => {
    if (step === null) return
    const id = window.setTimeout(() => setStep(step + 1 < SEASON.length ? step + 1 : null), STEP_MS)
    return () => clearTimeout(id)
  }, [step])

  if (!farm)
    return (
      <div className="container page">
        <p className="muted">This farm doesn’t exist.</p>
      </div>
    )

  const toFarm = () => go({ screen: 'farm', farmId, farmTab: 'overview' })
  const farmer = farm.farmer.split(' ')[0]

  if (!adoption || adoption.status !== 'approved') {
    return (
      <div className="container page narrow palm-empty">
        <button className="back-pill" onClick={toFarm}>
          ← {farm.name}
        </button>
        <h1 className="page-title">You don’t have a palm at {farm.name} yet</h1>
        <p className="muted">
          {adoption?.status === 'pending'
            ? `${farmer} hasn’t answered yet. Your palm appears here as soon as the answer on WhatsApp is yes.`
            : `Ask ${farmer} for one: ${farmer} picks a palm for you, and you follow it here all season.`}
        </p>
        {!adoption && <AdoptInvite farm={farm} buyerId={buyerId} />}
        {adoption && (
          <div className="row gap wrap">
            <button className="btn btn-primary" onClick={() => (toFarm(), window.setTimeout(() => document.getElementById(MY_PALM_ID)?.scrollIntoView({ block: 'center' }), 80))}>
              See your request
            </button>
            {farm.id === 'oasis' && (
              <button className="btn btn-ghost" onClick={() => useSite.setState({ consoleOpen: true, consoleTab: 'wa' })}>
                <Icon name="chat" size={18} /> Answer as {farmer} (demo)
              </button>
            )}
          </div>
        )}
      </div>
    )
  }

  const live = palmPhase(st, farmId, adoption.variety)
  const preview = step === null ? null : SEASON[step]
  const phase = preview ?? live
  const ready = harvestReady(phase)
  const variety = tr(VARIETY[adoption.variety], 'en')
  const latest = latestAbout(st, farmId, adoption.variety)

  return (
    <div className={cls('palm-page', `phase-${phase}`, ready && 'is-ready')}>
      <div className="palm-light" aria-hidden />

      <header className="container palm-head">
        <button className="back-pill" onClick={toFarm}>
          ← {farm.name}
        </button>
        <p className="eyebrow">
          Your palm · #{adoption.palm} · <Txt t={VARIETY[adoption.variety]} lang={buyer.lang} />
        </p>
        <h1 className="palm-title palm-phase" key={phase}>
          {PHASE_TITLE[phase]}
        </h1>
        <p className="palm-head-sub" key={`s-${phase}`}>
          {phaseSub(phase, variety, seasonOf(adoption.variety), farmer)}
        </p>
        {preview && <span className="preview-chip">Preview of the season · today it is {tr(PHASE_NAME[live], 'en').toLowerCase()}</span>}
      </header>

      <div className="container palm-hud">
        <aside className="hud hud-start">
          <div>
            <h3 className="hud-label">Stage</h3>
            <StageTrack phase={phase} lang={buyer.lang} />
          </div>
          <dl className="hud-facts">
            <div>
              <dt>Your share</dt>
              <dd>5 kg of dates</dd>
            </div>
            <div>
              <dt>Season</dt>
              <dd>{seasonOf(adoption.variety)}</dd>
            </div>
            <div>
              <dt>Yours since</dt>
              <dd>{fmtDate(adoption.decidedTs ?? adoption.ts)}</dd>
            </div>
            <div>
              <dt>Farm</dt>
              <dd>
                <button className="link" onClick={toFarm}>
                  {farm.name}
                </button>
              </dd>
            </div>
          </dl>
          <button className="btn btn-ghost hud-play" onClick={() => setStep(preview ? null : 0)}>
            {preview ? <Icon name="close" size={16} /> : <Icon name="play" size={16} />}
            {preview ? 'Back to today' : 'Play the season'}
          </button>
        </aside>

        <div className="palm-center">
          <PalmArt phase={phase} color={VARIETY_INFO[adoption.variety].color} box={ready ? adoption.palm : undefined} />
          <span className="palm-hint">
            {tr(PHASE_NAME[phase], 'en')} · {ready ? 'your share is boxed and waiting' : `the palm changes with ${farmer}’s updates`}
          </span>
        </div>

        <aside className="hud hud-end">
          <div className="hud-note">
            <h3 className="hud-label">
              {farmer} on the {variety}
            </h3>
            {latest ? (
              <>
                {latest.audio && <Voice audio={latest.audio} />}
                <NoteQuote u={latest} lang={buyer.lang} farm={farm} />
              </>
            ) : (
              <p className="muted">
                {farmer} hasn’t said anything about {variety} yet this season.
              </p>
            )}
          </div>
          <PalmDiary farm={farm} adoption={adoption} lang={buyer.lang} />
        </aside>

        {ready && !preview && (
          <section className="harvest-pick" id="collect">
            <HarvestPickup farm={farm} adoption={adoption} buyerId={buyerId} />
          </section>
        )}
      </div>

      <footer className="container palm-foot">
        <button className="btn btn-ghost" onClick={toFarm}>
          Back to {farm.name}
        </button>
        <button
          className="link small muted"
          onClick={() => {
            st.dropPalm(buyerId, farmId)
            toFarm()
          }}
        >
          Give the palm back
        </button>
      </footer>
    </div>
  )
}

const METHODS: { id: PickupMethod; icon: string; desc: (farm: Farm) => string }[] = [
  { id: 'farm', icon: 'palm', desc: (f) => `Come to ${f.name} in ${f.area.split(' · ')[0]} and meet ${f.farmer.split(' ')[0]}.` },
  { id: 'festival', icon: 'pin', desc: (f) => `${f.farmer.split(' ')[0]} brings your box to the farm’s booth at Liwa Festival.` },
  { id: 'delivery', icon: 'truck', desc: () => 'Sent to your city in a cool box. Delivery is paid on arrival.' },
]
const CITIES: City[] = ['abudhabi', 'alain', 'dubai', 'sharjah', 'other']

/** Three ways to get the share: pick one (and a city, for delivery), then confirm. */
function HarvestPickup({ farm, adoption, buyerId }: { farm: Farm; adoption: Adoption; buyerId: string }) {
  const st = useStore()
  const [method, setMethod] = useState<PickupMethod | null>(adoption.pickup?.method ?? null)
  const [city, setCity] = useState<City>(adoption.pickup?.city ?? 'abudhabi')
  const [editing, setEditing] = useState(!adoption.pickup)
  const farmer = farm.farmer.split(' ')[0]

  if (adoption.pickup && !editing) {
    const p = adoption.pickup
    return (
      <div className="pick-done">
        <span className="pick-done-icon">
          <Icon name="check" size={22} />
        </span>
        <div>
          <strong>
            {PICKUP_LABEL[p.method]}
            {p.method === 'delivery' && p.city && ` · ${CITY_EN[p.city]}`}
          </strong>
          <p className="small muted">{farmer} knows, and will message you to agree on the day.</p>
        </div>
        <button className="link" onClick={() => setEditing(true)}>
          Change
        </button>
      </div>
    )
  }

  return (
    <>
      <h2 className="harvest-pick-title">How would you like your dates?</h2>
      <div className="pick-options" role="radiogroup" aria-label="How would you like your dates?">
        {METHODS.map((m) => (
          <button key={m.id} type="button" role="radio" aria-checked={method === m.id} className={cls('pick-option', method === m.id && 'on')} onClick={() => setMethod(m.id)}>
            <span className="pick-icon">
              <Icon name={m.icon} size={22} />
            </span>
            <strong>{PICKUP_LABEL[m.id]}</strong>
            <span className="small muted">{m.desc(farm)}</span>
          </button>
        ))}
      </div>
      {method === 'delivery' && (
        <div className="pick-cities">
          <span className="small strong">Deliver to</span>
          {CITIES.map((c) => (
            <button key={c} type="button" className={cls('chip', city === c && 'on')} aria-pressed={city === c} onClick={() => setCity(c)}>
              {CITY_EN[c]}
            </button>
          ))}
        </div>
      )}
      <button
        className="btn btn-primary btn-lg pick-confirm"
        disabled={!method}
        onClick={() => {
          if (!method) return
          st.choosePickup(buyerId, farm.id, method, city)
          setEditing(false)
        }}
      >
        <Icon name="check" size={18} /> Confirm
      </button>
    </>
  )
}
