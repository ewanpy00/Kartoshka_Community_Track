/**
 * What is ripe on a farm, derived only from the farmer's own notes, and the
 * assistant's short answers to buyers built from the same notes.
 */
import { detectIntent, findVariety } from './extract'
import { fmtDate, fmtSeason, summarySentence, tr, VARIETY, VARIETY_INFO } from './i18n'
import type { Farm, Note, Status, UiLang, VarietyId } from './types'

/** A note older than this no longer says anything about today. */
const RECENT = 60 * 24 * 3600 * 1000

export interface VarietyState {
  variety: VarietyId
  status: Status
  /** latest note about this variety, recent or not */
  note?: Note
  fresh: boolean
  /** what the palms show in the 3D grove: tamr is in storage, not on the palm */
  fruit: 'ripe' | 'ripening' | 'none'
}

export function varietyStates(farm: Farm, notes: Note[], now = Date.now()): VarietyState[] {
  return farm.varieties.map((variety) => {
    const note = notes.find((n) => n.summary?.variety === variety)
    const fresh = !!note && now - note.ts < RECENT
    const status: Status = fresh ? note!.summary!.status : 'off_season'
    const onPalm = note?.summary?.stage !== 'tamr'
    const fruit = fresh && onPalm ? (status === 'ready' ? 'ripe' : status === 'ripening' ? 'ripening' : 'none') : 'none'
    return { variety, status, note, fresh, fruit }
  })
}

/** What an adopted palm looks like, from the farmer's latest note about its variety. */
export type PalmPhase = 'resting' | 'kimri' | 'khalal' | 'rutab' | 'tamr' | 'harvested'

export function palmPhase(s: VarietyState): PalmPhase {
  const sum = s.fresh ? s.note?.summary : undefined
  if (!sum) return 'resting'
  if (sum.status === 'sold_out') return 'harvested'
  if (sum.stage) return sum.stage
  return sum.status === 'ready' ? 'rutab' : 'khalal'
}

/** Fresh rutab or stored tamr: the adopter's share can be collected. */
export const harvestReady = (p: PalmPhase) => p === 'rutab' || p === 'tamr'

/** The farmer's words in the reader's language, or a sentence built from what was understood. */
export function noteText(n: Note, lang: UiLang) {
  if (lang !== 'en') return n.original
  return n.translations.en ?? (n.summary ? summarySentence(n.summary, lang) : n.original)
}

/** The variety whose fresh season comes next, counted from this month. */
export function nextSeason(farm: Farm, now = Date.now()): { variety: VarietyId; month: number } {
  const m = new Date(now).getMonth() + 1
  let best = { variety: farm.varieties[0], month: VARIETY_INFO[farm.varieties[0]].months[0], wait: 99 }
  for (const v of farm.varieties) {
    const first = VARIETY_INFO[v].months[0]
    const wait = (first - m + 12) % 12
    if (wait < best.wait) best = { variety: v, month: first, wait }
  }
  return { variety: best.variety, month: best.month }
}

export function monthName(month: number, lang: UiLang) {
  return new Intl.DateTimeFormat(lang === 'en' ? 'en' : 'ar-AE', { month: 'long' }).format(new Date(2026, month - 1, 15))
}

/**
 * The assistant answers availability questions from the latest notes.
 * Anything else (price, delivery, wholesale) goes to the farmer: returns undefined.
 */
export function assistantAnswer(text: string, farm: Farm, notes: Note[], lang: UiLang): string | undefined {
  if (detectIntent(text) !== 'availability') return undefined
  const states = varietyStates(farm, notes)
  const name = tr(farm.short, lang)
  const ar = lang !== 'en'
  const asked = findVariety(text)

  const fromNote = (n: Note) => (ar ? ` (من تحديث ${name}، ${fmtDate(n.ts, lang)})` : ` (from ${name}’s note, ${fmtDate(n.ts, lang)})`)
  /** "Khalas is available, plenty (from Salem’s note, Nov 2)." */
  const cite = (n: Note) => summarySentence(n.summary!, lang).replace(/[.।]\s*$/, '') + fromNote(n) + '.'

  if (asked) {
    const s = states.find((x) => x.variety === asked)
    const v = tr(VARIETY[asked], lang)
    if (!s) return ar ? `${name} ما يزرع ${v}.` : `${name} doesn’t grow ${v}.`
    if (s.fresh && s.note?.summary) return cite(s.note)
    const season = fmtSeason(VARIETY_INFO[asked].months, lang)
    return ar
      ? `${v} مب في موسمه الحين، عادةً يرطب في ${season}. تابع المزرعة و${name} بيعلمك أول ما يجهز.`
      : `${v} isn’t in season now; it usually ripens in ${season}. Follow the farm and ${name} will tell you as soon as it’s ready.`
  }

  const ready = states.filter((s) => s.fresh && s.status === 'ready' && s.note?.summary)
  const next = nextSeason(farm)
  const nextLine = ar
    ? `أول رطب في الموسم الياي: ${tr(VARIETY[next.variety], lang)} في ${monthName(next.month, lang)}.`
    : `The next fresh dates will be ${tr(VARIETY[next.variety], lang)} in ${monthName(next.month, lang)}.`
  if (!ready.length) return (ar ? 'ما في حصاد الحين. ' : 'Nothing is being harvested right now. ') + nextLine
  const lines = ready.map((s) => cite(s.note!))
  return [...lines, nextLine].join(' ')
}
