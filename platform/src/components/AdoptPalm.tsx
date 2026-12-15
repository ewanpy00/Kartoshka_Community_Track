/**
 * "Adopt a palm" on the farm page.
 *
 *  - AdoptInvite: pick a variety (the next one in season is chosen) and press one button.
 *    The request goes to the farmer's WhatsApp with two reply buttons.
 *  - MyPalm: the request while the farmer decides, then the buyer's own palm with
 *    its stage and a link to its own page (site/PalmPage).
 *  - AdoptSide: the short version for the farm page sidebar.
 *  - PalmArt: the animated palm drawing. No 3D: an SVG that sways and shows the
 *    stage in its dates, with a box of the buyer's share once the harvest is ready.
 */
import { useId, useState } from 'react'
import { fmtDate, summarySentence, tr, VARIETY, VARIETY_INFO, STAGE } from '../data/i18n'
import { harvestReady, palmDiary, palmPhase, PHASE_NAME, PHASE_TITLE, phaseSub, type PalmPhase } from '../data/palm'
import type { Adoption, Farm, HarvestUpdate, Lang, Stage, VarietyId } from '../data/types'
import { go, useSite } from '../site/router'
import { useStore } from '../store'
import { cls, Icon, StatusPill, Txt } from './ui'

export const MY_PALM_ID = 'my-palm'

const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const seasonOf = (v: VarietyId) => VARIETY_INFO[v].months.map((m) => MONTH[m - 1]).join('–')

/** The variety whose season comes next, counted from the demo's month. */
export function nextInSeason(farm: Farm, now: number): VarietyId {
  const m = new Date(now).getMonth() + 1
  let best = { v: farm.varieties[0], wait: 99 }
  for (const v of farm.varieties) {
    const months = VARIETY_INFO[v].months
    const wait = months.includes(m) ? 0 : (months[0] - m + 12) % 12
    if (wait < best.wait) best = { v, wait }
  }
  return best.v
}

const openFarmerChat = () => useSite.setState({ consoleOpen: true, consoleTab: 'wa' })
const first = (farm: Farm) => farm.farmer.split(' ')[0]

export function AdoptInvite({ farm, buyerId }: { farm: Farm; buyerId: string }) {
  const st = useStore()
  const lang = st.buyers.find((b) => b.id === buyerId)!.lang
  const [variety, setVariety] = useState<VarietyId>(() => nextInSeason(farm, st.now))
  const send = () => {
    st.requestPalm(buyerId, farm.id, variety)
    window.setTimeout(() => document.getElementById(MY_PALM_ID)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80)
  }

  return (
    <section className="adopt-card phase-rutab">
      <div className="adopt-art">
        <PalmArt fill phase="rutab" color={VARIETY_INFO[variety].color} />
      </div>
      <div className="adopt-body">
        <p className="eyebrow">Adopt a palm</p>
        <h2 className="adopt-title">Follow one palm through the season</h2>
        <p className="muted">
          {first(farm)} gives you one palm on the farm. You watch it turn from green kimri to ripe rutab through the farm’s own updates, and 5 kg of its dates are kept for you.
        </p>
        <div className="adopt-pick">
          <span className="adopt-pick-label">Which dates?</span>
          <div className="adopt-varieties" role="radiogroup" aria-label="Which dates?">
            {farm.varieties.map((v) => (
              <button key={v} type="button" role="radio" aria-checked={v === variety} className={cls('adopt-variety', v === variety && 'on')} onClick={() => setVariety(v)}>
                <span className="variety-dot" style={{ background: VARIETY_INFO[v].color }} />
                <Txt t={VARIETY[v]} lang={lang} />
                <small>{seasonOf(v)}</small>
              </button>
            ))}
          </div>
        </div>
        <button className="btn btn-primary btn-lg" onClick={send}>
          <Icon name="palm" size={18} /> Ask {first(farm)} for a palm
        </button>
        <p className="small muted">{first(farm)} answers on WhatsApp. No payment now: you pay when you collect your dates.</p>
      </div>
    </section>
  )
}

export function MyPalm({ farm, adoption, buyerId }: { farm: Farm; adoption: Adoption; buyerId: string }) {
  const st = useStore()
  const lang = st.buyers.find((b) => b.id === buyerId)!.lang
  const color = VARIETY_INFO[adoption.variety].color

  if (adoption.status === 'pending') {
    return (
      <section className="adopt-card phase-pending" id={MY_PALM_ID}>
        <div className="adopt-art">
          <PalmArt fill phase="sapling" color={color} />
        </div>
        <div className="adopt-body">
          <p className="eyebrow">Your palm</p>
          <h2 className="adopt-title">Waiting for {first(farm)}</h2>
          <p className="muted">
            Your request for a <Txt t={VARIETY[adoption.variety]} lang={lang} /> palm is on {first(farm)}’s WhatsApp. Once it’s a yes, your palm gets its number.
          </p>
          <p className="pending-line">
            <span className="pending-dot" /> Sent {fmtDate(adoption.ts)}
          </p>
          <div className="adopt-actions">
            {farm.id === 'oasis' && (
              <button className="btn btn-ghost" onClick={openFarmerChat}>
                <Icon name="chat" size={18} /> Answer as {first(farm)} (demo)
              </button>
            )}
            <button className="link small muted" onClick={() => st.dropPalm(buyerId, farm.id)}>
              Cancel the request
            </button>
          </div>
        </div>
      </section>
    )
  }

  if (adoption.status === 'declined') {
    return (
      <section className="adopt-card phase-resting" id={MY_PALM_ID}>
        <div className="adopt-art">
          <PalmArt fill phase="sapling" color={color} />
        </div>
        <div className="adopt-body">
          <p className="eyebrow">Your palm</p>
          <h2 className="adopt-title">No {tr(VARIETY[adoption.variety], 'en')} palm free this season</h2>
          <p className="muted">{first(farm)} has given all of them away. Another variety may still have one.</p>
          <div className="adopt-actions">
            <button className="btn btn-primary" onClick={() => st.dropPalm(buyerId, farm.id)}>
              Choose another variety
            </button>
          </div>
        </div>
      </section>
    )
  }

  const phase = palmPhase(st, farm.id, adoption.variety)
  const ready = harvestReady(phase)
  const latest = palmDiary(st, adoption)[0]
  const variety = tr(VARIETY[adoption.variety], 'en')

  return (
    <section className={cls('adopt-card', 'my-palm', `phase-${phase}`)} id={MY_PALM_ID}>
      <div className="adopt-art">
        <PalmArt fill phase={phase} color={color} box={ready ? adoption.palm : undefined} />
        <span className="palm-tag">#{adoption.palm}</span>
      </div>
      <div className="adopt-body">
        <p className="eyebrow">
          Your palm · #{adoption.palm} · <Txt t={VARIETY[adoption.variety]} lang={lang} />
        </p>
        <h2 className="adopt-title palm-phase" key={phase}>
          {PHASE_TITLE[phase]}
        </h2>
        <p className="muted">{phaseSub(phase, variety, seasonOf(adoption.variety), first(farm))}</p>
        <StageTrack phase={phase} lang={lang} />
        {latest && <NoteQuote u={latest} lang={lang} farm={farm} />}
        {ready && adoption.pickup ? (
          <p className="palm-kept">
            <Icon name="check" size={16} /> {PICKUP_LABEL[adoption.pickup.method]} · {first(farm)} will message you about the day
          </p>
        ) : (
          !ready && (
            <p className="palm-kept">
              <Icon name="check" size={16} /> 5 kg of this palm’s dates are kept for you
            </p>
          )
        )}
        <div className="adopt-actions">
          <button className="btn btn-primary" onClick={() => go({ screen: 'palm', farmId: farm.id })}>
            <Icon name={ready ? 'bag' : 'palm'} size={18} />
            {ready && !adoption.pickup ? 'Choose how to collect' : 'Open your palm'}
          </button>
        </div>
      </div>
    </section>
  )
}

/** The farm page sidebar: a short line about the buyer's palm, or the invitation. */
export function AdoptSide({ farm, buyerId }: { farm: Farm; buyerId: string }) {
  const st = useStore()
  const lang = st.buyers.find((b) => b.id === buyerId)!.lang
  const mine = st.adoptions.find((a) => a.buyerId === buyerId && a.farmId === farm.id)
  const scroll = () => {
    st.setUi(buyerId, { farmTab: 'overview' })
    window.setTimeout(() => document.getElementById(MY_PALM_ID)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80)
  }
  if (mine?.status === 'approved') {
    const phase = palmPhase(st, farm.id, mine.variety)
    return (
      <section className="card adopt-side">
        <div className="row between">
          <strong>
            🌴 Your palm #{mine.palm} · <Txt t={VARIETY[mine.variety]} lang={lang} />
          </strong>
          <StatusPill status={st.status[`${farm.id}:${mine.variety}`]?.status ?? 'off_season'} lang={lang} />
        </div>
        <p className="small muted">
          Now: <strong>{tr(PHASE_NAME[phase], 'en')}</strong>. {harvestReady(phase) ? 'Your share is ready to collect.' : 'You get every update about it first.'}
        </p>
        <button className="link small" onClick={() => go({ screen: 'palm', farmId: farm.id })}>
          Open your palm →
        </button>
      </section>
    )
  }
  return (
    <section className="card adopt-side">
      <strong>{mine ? '🌴 Palm request sent' : 'Adopt a palm'}</strong>
      <p className="small muted">
        {mine ? `Waiting for ${first(farm)} to answer on WhatsApp.` : `Follow one palm through the season. ${first(farm)} keeps 5 kg of its harvest for you.`}
      </p>
      <button className="link small" onClick={scroll}>
        {mine ? 'See your request →' : 'Choose a palm →'}
      </button>
    </section>
  )
}

export const PICKUP_LABEL = { farm: 'Pick up at the farm', festival: 'Collect at the Liwa Festival booth', delivery: 'Delivery' } as const

/** The farmer's latest words about the palm, in the reader's language. */
export function NoteQuote({ u, lang, farm }: { u: HarvestUpdate; lang: Lang; farm: Farm }) {
  return (
    <blockquote className="palm-latest">
      <Txt t={noteText(u, lang)} lang={lang} />
      <cite className="small muted">
        — {first(farm)}, {fmtDate(u.ts)}
      </cite>
    </blockquote>
  )
}

export const noteText = (u: HarvestUpdate, lang: Lang) => u.translations[lang] ?? (u.summary ? summarySentence(u.summary, lang) : u.original)

/** Everything the farmer said about the palm's variety since it became the buyer's. */
export function PalmDiary({ farm, adoption, lang }: { farm: Farm; adoption: Adoption; lang: Lang }) {
  const st = useStore()
  const diary = palmDiary(st, adoption)
  return (
    <div className="palm-diary">
      <h3 className="hud-label">Palm diary</h3>
      <ul>
        {diary.map((u) => (
          <li key={u.id}>
            <span className="diary-date">{fmtDate(u.ts)}</span>
            <Txt t={noteText(u, lang)} lang={lang} />
          </li>
        ))}
        <li>
          <span className="diary-date">{fmtDate(adoption.decidedTs ?? adoption.ts)}</span>
          <span>
            {first(farm)} gave you palm #{adoption.palm}.
          </span>
        </li>
      </ul>
      {diary.length === 0 && <p className="small muted">No update about {tr(VARIETY[adoption.variety], 'en')} since then. The next one will appear here.</p>}
    </div>
  )
}

const STEPS: Stage[] = ['kimri', 'khalal', 'rutab', 'tamr']

export function StageTrack({ phase, lang }: { phase: PalmPhase; lang: Lang }) {
  const now = phase === 'harvested' ? STEPS.length : STEPS.indexOf(phase as Stage)
  return (
    <ol className="stage-track">
      {STEPS.map((x, i) => {
        const [label, hint] = tr(STAGE[x], 'en').replace(')', '').split(' (')
        return (
          <li key={x} className={cls(i < now && 'done', i === now && 'now')}>
            <span className="stage-dot" />
            <span className="stage-name">{label}</span>
            <small>{lang === 'en' ? hint : <Txt t={STAGE[x]} lang={lang} />}</small>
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
 * With `box`, the buyer's share stands at the foot of the palm, labelled with its number.
 */
/**
 * The drawn palm. With `fill` it fills its frame instead of keeping its own width: the palm stays
 * at the bottom centre and the dunes run to both edges, so a wide card has no bare corners.
 */
export function PalmArt({ phase, color, grow, box, fill }: { phase: PalmPhase | 'sapling'; color: string; grow?: boolean; box?: number; fill?: boolean }) {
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
    <svg className={cls('palm-art', `palm-${phase}`, fill && 'palm-fill')} viewBox="0 0 240 280" preserveAspectRatio="xMidYMax meet" aria-hidden>
      <defs>
        <radialGradient id={`${id}-glow`}>
          <stop offset="0%" stopColor="#ffd36b" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#ffd36b" stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle className="palm-sun" cx="190" cy="56" r="20" />
      <path className="palm-dune-far" d={fill ? 'M-480 232 Q -300 214 -140 230 T 0 238 Q 70 216 140 234 T 240 228 Q 400 214 560 232 T 720 230 V280 H-480 Z' : 'M0 238 Q 70 216 140 234 T 240 228 V280 H0 Z'} />
      <path className="palm-dune" d={fill ? 'M-480 252 Q -320 238 -160 250 T 0 256 Q 80 240 160 254 T 240 250 Q 400 238 560 252 T 720 250 V280 H-480 Z' : 'M0 256 Q 80 240 160 254 T 240 250 V280 H0 Z'} />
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
                {phase === 'rutab' && <circle cx="0" cy="22" r="44" fill={`url(#${id}-glow)`} className="palm-glow-ring" />}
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

      {box !== undefined ? (
        <g transform="translate(182 252)" className="palm-box" key="box">
          {HEAP.map(([x, y], i) => (
            <ellipse key={i} cx={x * 1.15} cy={y - 14} rx="4.4" ry="3.3" fill={phase === 'tamr' ? '#5a3216' : color} className="date" />
          ))}
          <path d="M-26 -16 H26 L23 6 H-23 Z" className="box-body" />
          <path d="M-28 -19 H28 V-14 H-28 Z" className="box-rim" />
          <rect x="-15" y="-11" width="30" height="12" rx="2" className="box-label" />
          <text x="0" y="-2" className="box-text" textAnchor="middle">
            #{box}
          </text>
        </g>
      ) : (
        (phase === 'tamr' || phase === 'harvested') && (
          <g transform="translate(176 240)" className="palm-basket" key={phase}>
            {phase === 'tamr' && HEAP.map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="4.2" ry="3.2" className="date-dry" />)}
            <path d="M-22 0 H22 L17 17 H-17 Z" className="basket" />
            <path d="M-20 6 H20 M-18.5 11.5 H18.5" className="basket-weave" />
          </g>
        )
      )}

      {phase === 'rutab' &&
        // the twinkle animates transform, so each spark sits in its own positioned group
        SPARKS.map(([x, y, d], i) => (
          <g key={i} transform={`translate(${x} ${y})`}>
            <path className="palm-spark" style={{ animationDelay: `${d}s` }} d="M0 -6 L1.3 -1.3 6 0 1.3 1.3 0 6 -1.3 1.3 -6 0 -1.3 -1.3 Z" />
          </g>
        ))}
    </svg>
  )
}
