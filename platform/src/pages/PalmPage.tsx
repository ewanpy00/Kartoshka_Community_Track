/**
 * The visitor's own palm. No frame and no scenery: the 3D palm stands in the
 * middle of the page and everything else sits around it.
 *
 *   top      the stage, in words
 *   left     the season track and a few facts (share, since, farm)
 *   right    the farmer's latest note about the palm, and its diary
 *   bottom   once the harvest is ready (rutab or tamr), how to collect it
 *
 * When the dates are ready the palm sinks away and a box of dates takes its
 * place, with "Your harvest is waiting". "Play the season" shows every stage in
 * turn, as a preview; the palm then returns to today.
 */
import { Suspense, useEffect, useState } from 'react'
import { AdoptInvite, Palm3D, PalmArt, PalmDiary, StageTrack } from '../components/AdoptPalm'
import { harvestReady, noteText, palmPhase, varietyStates, type PalmPhase } from '../data/harvest'
import { fmtDate, fmtSeason, tr, VARIETY, VARIETY_INFO } from '../data/i18n'
import type { Adoption, City, Farm, PickupMethod, T } from '../data/types'
import { href } from '../router'
import { useAdoption, useApp, useNotes } from '../state'
import { useT, type StringKey } from '../strings'
import { cls, Icon, VoiceNote } from '../ui'

const SEASON: PalmPhase[] = ['kimri', 'khalal', 'rutab', 'tamr', 'harvested']
const STEP_MS = 3600

export function PalmPage({ farm }: { farm: Farm }) {
  const t = useT()
  const lang = useApp((s) => s.lang)
  const drop = useApp((s) => s.dropPalm)
  const adoption = useAdoption(farm.id)
  const notes = useNotes(farm.id)
  const [step, setStep] = useState<number | null>(null)
  const name = tr(farm.short, lang)

  // Walk through the season, one stage every few seconds, then back to today.
  useEffect(() => {
    if (step === null) return
    const id = window.setTimeout(() => setStep(step + 1 < SEASON.length ? step + 1 : null), STEP_MS)
    return () => clearTimeout(id)
  }, [step])

  if (!adoption || adoption.status !== 'approved') {
    return (
      <div className="wrap section palm-empty">
        <a className="palm-back" href={href(`/farm/${farm.id}`)}>
          ← {tr(farm.farmName, lang)}
        </a>
        <h1 className="display-sm">{t('noPalmTitle')}</h1>
        <p className="lead">{adoption?.status === 'pending' ? t('noPalmPending', { name }) : t('noPalmSub', { name })}</p>
        {!adoption && <AdoptInvite farm={farm} viaToken={false} />}
        {adoption && (
          <a className="btn btn-primary" href={href(`/farm/${farm.id}`)}>
            {t('toFarm')}
          </a>
        )}
      </div>
    )
  }

  const s = varietyStates(farm, notes).find((x) => x.variety === adoption.variety)!
  const live = palmPhase(s)
  const preview = step === null ? null : SEASON[step]
  const phase = preview ?? live
  const ready = harvestReady(phase)
  const variety = tr(VARIETY[adoption.variety], lang)
  const months = fmtSeason(VARIETY_INFO[adoption.variety].months, lang)
  const latest = s.note?.summary ? s.note : undefined
  const n = adoption.palm ?? ''

  return (
    <div className={cls('palm-page', `phase-${phase}`, ready && 'is-ready')}>
      <div className="palm-glow" aria-hidden />

      <header className="wrap palm-head">
        <a className="palm-back" href={href(`/farm/${farm.id}`)}>
          ← {tr(farm.farmName, lang)}
        </a>
        <p className="eyebrow">
          {t('yourPalm')} · {t('palmNo', { n, variety })}
        </p>
        <h1 className="display-sm palm-phase" key={ready ? 'ready' : phase}>
          {ready ? t('harvestTitle') : t(`phase_${phase}` as StringKey)}
        </h1>
        <p className="palm-head-sub" key={`s-${phase}`}>
          {ready ? t(`harvestSub_${phase}` as StringKey, { variety, n, name }) : t(`phaseSub_${phase}` as StringKey, { variety, months })}
        </p>
        {preview && <span className="preview-chip">{t('previewing')}</span>}
      </header>

      <div className="wrap palm-hud">
        <aside className="hud hud-start">
          <div className="hud-block">
            <h3 className="hud-label">{t('hudStage')}</h3>
            <StageTrack phase={phase} lang={lang} />
          </div>
          <dl className="hud-facts">
            <div>
              <dt>{t('hudShare')}</dt>
              <dd>{t('hudShareValue')}</dd>
            </div>
            <div>
              <dt>{t('hudSeason')}</dt>
              <dd>{months}</dd>
            </div>
            <div>
              <dt>{t('hudSince')}</dt>
              <dd>{fmtDate(adoption.decidedTs ?? adoption.ts, lang)}</dd>
            </div>
            <div>
              <dt>{t('hudFarm')}</dt>
              <dd>
                <a href={href(`/farm/${farm.id}`)}>{tr(farm.farmName, lang)}</a>
              </dd>
            </div>
          </dl>
          <button className={cls('btn', 'btn-ghost', 'hud-play')} onClick={() => setStep(preview ? null : 0)}>
            {preview ? <Icon name="close" size={18} /> : <PlayIcon />}
            {preview ? t('seasonStop') : t('seasonPlay')}
          </button>
        </aside>

        <div className="palm-center">
          <Suspense
            fallback={
              <div className="palm3d palm3d-fallback">
                <PalmArt phase={phase} color={VARIETY_INFO[adoption.variety].color} />
              </div>
            }
          >
            <Palm3D
              phase={phase}
              variety={adoption.variety}
              label={{ title: t('boxTitle', { n }), sub: variety, rtl: lang !== 'en' }}
            />
          </Suspense>
          <span className="palm-hint">
            {tr(STAGE_LABEL[phase], lang)} · {ready ? t('palmHintBox') : t('palmHint')}
          </span>
        </div>

        <aside className="hud hud-end">
          <div className="hud-note">
            <div className="note-head">
              <span className="avatar">{name[0]}</span>
              <div>
                <strong>{t('palmLatestTitle', { name, variety })}</strong>
                {latest && <span className="muted small">{fmtDate(latest.ts, lang, true)}</span>}
              </div>
            </div>
            {latest ? (
              <>
                {latest.audio && <VoiceNote audio={latest.audio} />}
                <p className={cls('note-text', lang !== 'en' && 'ar')}>{noteText(latest, lang)}</p>
              </>
            ) : (
              <p className="muted">{t('palmNoNote', { name, variety })}</p>
            )}
          </div>
          <PalmDiary farm={farm} adoption={adoption} notes={notes} />
        </aside>

        {ready && !preview && (
          <section className="harvest-pick" id="collect">
            <HarvestPickup farm={farm} adoption={adoption} />
          </section>
        )}
      </div>

      <footer className="wrap palm-foot">
        <a className="btn btn-ghost" href={href(`/farm/${farm.id}`)}>
          {t('toFarm')}
        </a>
        <button
          className="link-btn small palm-giveback"
          onClick={() => {
            drop(farm.id)
            window.location.hash = `#/farm/${farm.id}`
          }}
        >
          {t('giveBack')}
        </button>
      </footer>
    </div>
  )
}

const STAGE_LABEL: Record<PalmPhase, T> = {
  resting: { en: 'Resting', 'ar-AE': 'ترتاح' },
  kimri: { en: 'Kimri', 'ar-AE': 'كمري' },
  khalal: { en: 'Khalal', 'ar-AE': 'خلال' },
  rutab: { en: 'Rutab', 'ar-AE': 'رطب' },
  tamr: { en: 'Tamr', 'ar-AE': 'تمر' },
  harvested: { en: 'Season over', 'ar-AE': 'خلص الموسم' },
}

const METHODS: { id: PickupMethod; icon: string }[] = [
  { id: 'farm', icon: 'palm' },
  { id: 'festival', icon: 'bell' },
  { id: 'delivery', icon: 'send' },
]
const CITIES: City[] = ['abudhabi', 'alain', 'dubai', 'sharjah', 'other']

/** Three ways to get the share: pick one (and a city, for delivery), then confirm. */
function HarvestPickup({ farm, adoption }: { farm: Farm; adoption: Adoption }) {
  const t = useT()
  const lang = useApp((s) => s.lang)
  const choose = useApp((s) => s.choosePickup)
  const [method, setMethod] = useState<PickupMethod | null>(adoption.pickup?.method ?? null)
  const [city, setCity] = useState<City>(adoption.pickup?.city ?? 'abudhabi')
  const [editing, setEditing] = useState(!adoption.pickup)
  const name = tr(farm.short, lang)
  const desc = (m: PickupMethod) => t(`pick_${m}_d` as StringKey, { name, farm: tr(farm.farmName, lang), place: tr(farm.place, lang) })

  if (adoption.pickup && !editing) {
    const p = adoption.pickup
    return (
      <div className="pick-done">
        <span className="pick-done-icon">
          <Icon name="check" size={22} />
        </span>
        <div>
          <strong>
            {t(`pick_${p.method}` as StringKey)}
            {p.method === 'delivery' && p.city && ` · ${t(`city_${p.city}` as StringKey)}`}
          </strong>
          <p className="muted">{t('pickDone', { name })}</p>
        </div>
        <button className="link-btn" onClick={() => setEditing(true)}>
          {t('pickChange')}
        </button>
      </div>
    )
  }

  return (
    <>
      <h2 className="harvest-pick-title">{t('pickTitle')}</h2>
      <div className="pick-options" role="radiogroup" aria-label={t('pickTitle')}>
        {METHODS.map((m) => (
          <button key={m.id} type="button" role="radio" aria-checked={method === m.id} className={cls('pick-option', method === m.id && 'on')} onClick={() => setMethod(m.id)}>
            <span className="pick-icon">
              <Icon name={m.icon} size={22} />
            </span>
            <strong>{t(`pick_${m.id}` as StringKey)}</strong>
            <span className="muted small">{desc(m.id)}</span>
          </button>
        ))}
      </div>
      {method === 'delivery' && (
        <div className="pick-cities">
          <span className="adopt-pick-label">{t('pickCity')}</span>
          {CITIES.map((c) => (
            <button key={c} type="button" className={cls('chip-btn', city === c && 'on')} aria-pressed={city === c} onClick={() => setCity(c)}>
              {t(`city_${c}` as StringKey)}
            </button>
          ))}
        </div>
      )}
      <button
        className="btn btn-primary pick-confirm"
        disabled={!method}
        onClick={() => {
          if (!method) return
          choose(adoption.id, method, city)
          setEditing(false)
        }}
      >
        <Icon name="check" size={18} />
        {t('pickConfirm')}
      </button>
    </>
  )
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden>
      <path d="M7 4.5v15l13-7.5z" fill="currentColor" />
    </svg>
  )
}
