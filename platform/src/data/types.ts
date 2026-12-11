export type Lang = 'en' | 'ar-AE' | 'ar-EG' | 'hi'
/** A text in several languages. Missing languages fall back (see i18n.tr). */
export type T = Partial<Record<Lang, string>>

/** The two languages the website itself is offered in. */
export type UiLang = 'en' | 'ar-AE'

export type VarietyId = 'khenaizi' | 'khalas' | 'barhi' | 'lulu' | 'fard'
export type Stage = 'kimri' | 'khalal' | 'rutab' | 'tamr'
export type Qty = 'limited' | 'plenty' | 'sold_out' | 'unknown'
export type Timing = 'now' | 'tomorrow' | 'this_week' | 'next_week' | 'two_weeks' | 'unknown'
export type Status = 'ripening' | 'ready' | 'sold_out' | 'off_season'
export type Intent = 'availability' | 'price' | 'pickup' | 'wholesale' | 'other'

/** What the assistant understood from a farmer's note. */
export interface Summary {
  variety: VarietyId
  stage?: Stage
  qty: Qty
  timing: Timing
  status: Status
}

/** One chapter of the family's story, oldest first. */
export interface Chapter {
  year: string
  title: T
  text: T
  img: string
  /** CSS object-position, so one photo can show different parts of the farm */
  focus?: string
  /** 0 = today (full colour) … 1 = oldest (sepia) */
  age: number
}

export interface Farm {
  id: string
  family: T
  farmName: T
  farmer: T
  /** first name, used in buttons: "Ask Salem" */
  short: T
  place: T
  founded: number
  generations: number
  palms: number
  varieties: VarietyId[]
  /** the farmer's own words, shown as a hand-written quote */
  quote: T
  cover: string
  coverFocus?: string
  chapters: Chapter[]
}

/** A voice or text note from the farmer. Harvest notes carry a summary. */
export interface Note {
  id: string
  farmId: string
  ts: number
  /** what the farmer said, in Emirati Arabic */
  original: string
  translations: T
  audio?: { src?: string; seconds: number }
  summary?: Summary
}

export interface Follow {
  farmId: string
  ts: number
  lang: UiLang
  phone?: string
  /** came from the festival token (QR / NFC) rather than the website */
  viaToken: boolean
}

export type PickupMethod = 'farm' | 'festival' | 'delivery'
export type City = 'abudhabi' | 'alain' | 'dubai' | 'sharjah' | 'other'

/** How the adopter will get the palm's share once the harvest is ready. */
export interface Pickup {
  method: PickupMethod
  /** for delivery */
  city?: City
  ts: number
}

/**
 * "Adopt a palm": a buyer asks for one palm of a variety; the farmer approves it
 * on WhatsApp and gives it a number. The palm then follows the farmer's notes.
 */
export interface Adoption {
  id: string
  farmId: string
  variety: VarietyId
  ts: number
  lang: UiLang
  status: 'pending' | 'approved' | 'declined'
  decidedTs?: number
  /** the palm the farmer gave, 1…farm.palms */
  palm?: number
  pickup?: Pickup
}

/** A buyer's question, forwarded to the farmer in Arabic. */
export interface Question {
  id: string
  farmId: string
  ts: number
  from: string
  lang: UiLang
  text: string
  /** what the farmer reads */
  arabic?: string
  /** instant answer from the latest notes, if the question was about availability */
  answer?: string
}
