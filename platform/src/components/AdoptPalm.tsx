/**
 * "Adopt a palm" on the farm page.
 *
 *  - AdoptInvite: pick a variety (one is already chosen) and press one button.
 *  - MyPalm: the request while the farmer decides, then the visitor's own palm
 *    in 3D (Palm3D), with a link to its own page (pages/PalmPage).
 *  - PalmArt: a light SVG palm for the invitation, shown before three.js loads.
 */
import { lazy, Suspense, useId, useState } from 'react'
import { harvestReady, nextSeason, noteText, palmPhase, type PalmPhase, type VarietyState } from '../data/harvest'
import { fmtDate, fmtSeason, STAGE, tr, VARIETY, VARIETY_INFO } from '../data/i18n'
import type { Adoption, Farm, Note, Stage, UiLang, VarietyId } from '../data/types'
import { href } from '../router'
import { useApp } from '../state'
import { useT, type StringKey } from '../strings'
import { cls, Icon } from '../ui'

export const MY_PALM_ID = 'my-palm'

/** three.js loads only when a visitor has a palm to look at. */
export const Palm3D = lazy(() => import('./Palm3D'))

export function AdoptInvite({ farm, viaToken }: { farm: Farm; viaToken: boolean }) {
  const t = useT()
  const lang = useApp((s) => s.lang)
  const [variety, setVariety] = useState<VarietyId>(() => nextSeason(farm).variety)
  const name = tr(farm.short, lang)

  const send = () => {
    const st = useApp.getState()
    st.requestPalm(farm.id, variety, lang)
    // Adopting a palm means hearing about it: follow the farm too, unless already following.
    if (!st.follows.some((f) => f.farmId === farm.id)) st.follow({ farmId: farm.id, lang, viaToken })
    window.setTimeout(() => document.getElementById(MY_PALM_ID)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80)
  }

  return (
    <div className="adopt-card phase-rutab">
      <div className="adopt-art">
        <PalmArt phase="rutab" color={VARIETY_INFO[variety].color} />
      </div>
      <div className="adopt-body">
        <h2 className="section-title">{t('adoptTitle')}</h2>
        <p className="muted">{t('adoptSub', { name })}</p>
        <div className="adopt-pick">
          <span className="adopt-pick-label">{t('adoptPick')}</span>
          <div className="adopt-varieties" role="radiogroup" aria-label={t('adoptPick')}>
            {farm.varieties.map((v) => (
              <button key={v} type="button" role="radio" aria-checked={v === variety} className={cls('adopt-variety', v === variety && 'on')} onClick={() => setVariety(v)}>
                <span className="variety-dot" style={{ background: VARIETY_INFO[v].color }} />
                <span>{tr(VARIETY[v], lang)}</span>
                <small>{fmtSeason(VARIETY_INFO[v].months, lang)}</small>
              </button>
            ))}
          </div>
        </div>
        <button className="btn btn-primary adopt-send" onClick={send}>
          <Icon name="palm" size={18} />
          {t('adoptSend', { name })}
        </button>
        <p className="muted small">{t('adoptFine', { name })}</p>
      </div>
    </div>
  )
}

export function MyPalm({ farm, adoption, states }: { farm: Farm; adoption: Adoption; states: VarietyState[] }) {
  const t = useT()
  const lang = useApp((s) => s.lang)
  const drop = useApp((s) => s.dropPalm)
  const name = tr(farm.short, lang)
  const variety = tr(VARIETY[adoption.variety], lang)

  if (adoption.status === 'pending') {
    return (
      <div className="adopt-card phase-pending" id={MY_PALM_ID}>
        <div className="adopt-art">
          <Suspense fallback={<PalmArt phase="sapling" color={VARIETY_INFO[adoption.variety].color} />}>
            <Palm3D phase="resting" variety={adoption.variety} sapling />
          </Suspense>
        </div>
        <div className="adopt-body">
          <p className="eyebrow">{t('yourPalm')}</p>
          <h2 className="section-title">{t('pendingTitle', { name })}</h2>
          <p className="muted">{t('pendingSub', { name, variety })}</p>
          <p className="pending-line">
            <span className="pending-dot" />
            {t('pendingWait', { name })}
          </p>
          <div className="adopt-actions">
            <a className="btn btn-ghost" href={href(`/farmer/${farm.id}`)} target="_blank" rel="noopener">
              <Icon name="chat" size={18} />
              {t('pendingDemo', { name })}
            </a>
            <button className="link-btn" onClick={() => drop(farm.id)}>
              {t('adoptCancel')}
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (adoption.status === 'declined') {
    return (
      <div className="adopt-card phase-resting" id={MY_PALM_ID}>
        <div className="adopt-art">
          <PalmArt phase="sapling" color={VARIETY_INFO[adoption.variety].color} />
        </div>
        <div className="adopt-body">
          <p className="eyebrow">{t('yourPalm')}</p>
          <h2 className="section-title">{t('declinedTitle', { name, variety })}</h2>
          <p className="muted">{t('declinedSub')}</p>
          <div className="adopt-actions">
            <button className="btn btn-primary" onClick={() => drop(farm.id)}>
              {t('declinedRetry')}
            </button>
          </div>
        </div>
      </div>
    )
  }

  const s = states.find((x) => x.variety === adoption.variety)
  if (!s) return null
  const phase = palmPhase(s)
  const ready = harvestReady(phase)
  const latest = s.fresh ? s.note : undefined
  const n = adoption.palm ?? ''

  return (
    <div className={cls('adopt-card', 'my-palm', `phase-${phase}`)} id={MY_PALM_ID}>
      <div className="adopt-art">
        <Suspense fallback={<PalmArt phase={phase} color={VARIETY_INFO[adoption.variety].color} />}>
          <Palm3D phase={phase} variety={adoption.variety} label={{ title: t('boxTitle', { n }), sub: variety, rtl: lang !== 'en' }} />
        </Suspense>
        <span className="palm-tag">#{n}</span>
      </div>
      <div className="adopt-body">
        <p className="eyebrow">
          {t('yourPalm')} · {t('palmNo', { n, variety })}
        </p>
        <h2 className="section-title palm-phase" key={ready ? 'ready' : phase}>
          {ready ? t('harvestTitle') : t(`phase_${phase}` as StringKey)}
        </h2>
        <p className="muted">
          {ready
            ? t(`harvestSub_${phase}` as StringKey, { variety, n, name })
            : t(`phaseSub_${phase}` as StringKey, { variety, months: fmtSeason(VARIETY_INFO[adoption.variety].months, lang) })}
        </p>
        <StageTrack phase={phase} lang={lang} />
        {latest?.summary && (
          <p className="palm-latest">
            “{noteText(latest, lang)}”
            <span className="muted small"> — {t('palmLatest', { name, date: fmtDate(latest.ts, lang) })}</span>
          </p>
        )}
        {ready && adoption.pickup ? (
          <p className="palm-kept">
            <Icon name="check" size={16} />
            {t(`pick_${adoption.pickup.method}` as StringKey)} · {t('pickDone', { name })}
          </p>
        ) : (
          !ready && (
            <p className="palm-kept">
              <Icon name="check" size={16} />
              {t('palmKept')}
            </p>
          )
        )}
        <div className="adopt-actions">
          <a className="btn btn-primary" href={href(`/palm/${farm.id}`)}>
            <Icon name={ready ? 'check' : 'cube'} size={18} />
            {ready && !adoption.pickup ? t('chooseCollect') : t('openPalm')}
          </a>
          <button className="link-btn small palm-giveback" onClick={() => drop(farm.id)}>
            {t('giveBack')}
          </button>
        </div>
      </div>
    </div>
  )
}

/** Everything the farmer said about the palm's variety since it became the visitor's, newest first. */
export function PalmDiary({ farm, adoption, notes }: { farm: Farm; adoption: Adoption; notes: Note[] }) {
  const t = useT()
  const lang = useApp((s) => s.lang)
  const name = tr(farm.short, lang)
  const since = adoption.decidedTs ?? adoption.ts
  const diary = notes.filter((n) => n.summary?.variety === adoption.variety && n.ts >= since)
  return (
    <div className="palm-diary">
      <h3>{t('diaryTitle')}</h3>
      <ul>
        {diary.map((n) => (
          <li key={n.id}>
            <span className="earlier-date">{fmtDate(n.ts, lang)}</span>
            <span className={cls(lang !== 'en' && 'ar')}>{noteText(n, lang)}</span>
          </li>
        ))}
        <li>
          <span className="earlier-date">{fmtDate(since, lang)}</span>
          <span>{t('diaryAdopted', { name, n: adoption.palm ?? '' })}</span>
        </li>
      </ul>
      {diary.length === 0 && <p className="muted small">{t('diaryEmpty', { name, variety: tr(VARIETY[adoption.variety], lang) })}</p>}
    </div>
  )
}

const STEPS: Stage[] = ['kimri', 'khalal', 'rutab', 'tamr']

export function StageTrack({ phase, lang }: { phase: PalmPhase; lang: UiLang }) {
  const now = phase === 'harvested' ? STEPS.length : STEPS.indexOf(phase as Stage)
  return (
    <ol className="stage-track">
      {STEPS.map((st, i) => {
        const [label, hint] = tr(STAGE[st], lang).replace(')', '').split(' (')
        return (
          <li key={st} className={cls(i < now && 'done', i === now && 'now')}>
            <span className="stage-dot" />
            <span className="stage-name">{label}</span>
            {hint && <small>{hint}</small>}
          </li>
        )
      })}
    </ol>
  )
}

// ---------------- the drawing ----------------

/** One frond, pointing right and drooping at the tip; the thick dashed stroke reads as leaflets. */
const RIB = 'M0 0 C 24 -20, 62 -22, 94 8'
const FRONDS = [-84, -52, -24, 4, 30]
const SAPLING_FRONDS = [-82, -58, -34]
const DATE_SPOTS: [number, number][] = [
  [0, 0],
  [-5, 2],
  [5, 2],
  [-7, 7],
  [0, 6],
  [7, 7],
  [-4, 11],
  [4, 11],
  [0, 15],
]
const CLUSTERS = [
  { x: -15, y: 20, delay: 0 },
  { x: 14, y: 18, delay: -1.3 },
  { x: 0, y: 26, delay: -2.6 },
]
const SPARKS: [number, number, number][] = [
  [78, 92, 0],
  [170, 84, 0.7],
  [92, 150, 1.4],
  [160, 142, 2.1],
]
const HEAP: [number, number][] = [
  [-14, -2],
  [-7, -4],
  [0, -5],
  [7, -4],
  [14, -2],
  [-10, -8],
  [-3, -9],
  [4, -9],
  [11, -7],
  [-5, -13],
  [3, -13],
]

const FRUIT: Partial<Record<PalmPhase, string>> = { kimri: '#7fa43e', khalal: '#e2b42a' }

/**
 * An animated date palm. It sways, its fronds flutter, and its bunches show the
 * stage: green (kimri), yellow (khalal), the variety's own colour and a glow
 * (rutab). At tamr the dates sit in a basket at its foot; when the harvest is
 * over the basket is empty. "sapling" is a young offshoot, for a request.
 */
export function PalmArt({ phase, color, grow }: { phase: PalmPhase | 'sapling'; color: string; grow?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const fruit = phase === 'rutab' ? color : phase === 'sapling' ? undefined : FRUIT[phase]

  const frond = (a: number, i: number, mirror: boolean, back: boolean) => (
    <g key={`${mirror ? 'l' : 'r'}${i}`} transform={`${mirror ? 'scale(-1 1) ' : ''}rotate(${a})`}>
      <g className="palm-frond" style={{ animationDelay: `${-(i * 0.7 + (mirror ? 0.35 : 0))}s` }}>
        <path d={RIB} className={cls('frond-leaves', back && 'back', i % 2 === 1 && 'alt')} />
        <path d={RIB} className="frond-rib" />
      </g>
    </g>
  )

  return (
    <svg className={cls('palm-art', `palm-${phase}`)} viewBox="0 0 240 280" aria-hidden>
      <defs>
        <radialGradient id={`${id}-glow`}>
          <stop offset="0%" stopColor="#ffd36b" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#ffd36b" stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle className="palm-sun" cx="190" cy="56" r="20" />
      <path className="palm-dune-far" d="M0 238 Q 70 216 140 234 T 240 228 V280 H0 Z" />
      <path className="palm-dune" d="M0 256 Q 80 240 160 254 T 240 250 V280 H0 Z" />
      <ellipse cx="126" cy="254" rx={phase === 'sapling' ? 26 : 48} ry="6" className="palm-shadow" />

      {phase === 'sapling' ? (
        <g transform="translate(124 254) scale(0.55)">
          <g className="palm-sapling">
            {SAPLING_FRONDS.map((a, i) => frond(a, i, true, true))}
            {SAPLING_FRONDS.map((a, i) => frond(a, i, false, false))}
          </g>
        </g>
      ) : (
        <g className={cls('palm-grow', grow && 'on')}>
          <g className="palm-sway">
            <path className="palm-trunk" d="M116 254 C 118 205, 120 150, 118 106 L 129 106 C 129 150, 130 205, 133 254 Z" />
            {Array.from({ length: 13 }, (_, i) => {
              const y = 247 - i * 11.4
              const w = 8.6 - i * 0.2
              return <path key={i} className="palm-bark" d={`M${124.5 - w} ${y} Q 124 ${y + 4} ${123.5 + w} ${y}`} />
            })}
            <g transform="translate(123.5 104)">
              <g className="palm-crown">
                {FRONDS.map((a, i) => frond(a - 8, i, true, true))}
                {FRONDS.map((a, i) => frond(a + 6, i, false, true))}
                {phase === 'rutab' && <circle cx="0" cy="22" r="44" fill={`url(#${id}-glow)`} className="palm-glow" />}
                {fruit && (
                  <g key={phase} className="palm-fruit">
                    {CLUSTERS.map((c, i) => (
                      <g key={i} className="palm-cluster" style={{ animationDelay: `${c.delay}s` }}>
                        <path d={`M0 4 Q ${c.x * 0.5} ${c.y * 0.3} ${c.x} ${c.y}`} className="cluster-stalk" />
                        {DATE_SPOTS.map(([dx, dy], k) => (
                          <ellipse key={k} cx={c.x + dx} cy={c.y + dy} rx="3.4" ry="4.3" fill={fruit} className="date" />
                        ))}
                      </g>
                    ))}
                  </g>
                )}
                {FRONDS.slice(1, 4).map((a, i) => frond(a + 14, i + 1, i % 2 === 0, false))}
                <circle r="6" className="palm-heart" />
              </g>
            </g>
          </g>
        </g>
      )}

      {(phase === 'tamr' || phase === 'harvested') && (
        <g transform="translate(176 240)" className="palm-basket" key={phase}>
          {phase === 'tamr' && HEAP.map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="4.2" ry="3.2" className="date-dry" />)}
          <path d="M-22 0 H22 L17 17 H-17 Z" className="basket" />
          <path d="M-20 6 H20 M-18.5 11.5 H18.5" className="basket-weave" />
        </g>
      )}

      {phase === 'rutab' &&
        SPARKS.map(([x, y, d], i) => (
          <path
            key={i}
            className="palm-spark"
            style={{ animationDelay: `${d}s` }}
            transform={`translate(${x} ${y})`}
            d="M0 -6 L1.3 -1.3 6 0 1.3 1.3 0 6 -1.3 1.3 -6 0 -1.3 -1.3 Z"
          />
        ))}
    </svg>
  )
}
