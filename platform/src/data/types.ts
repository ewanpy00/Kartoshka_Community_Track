export type Lang = 'en' | 'ar-AE' | 'ar-EG' | 'hi'
/** A text in several languages. Missing languages fall back (see i18n.tr). */
export type T = Partial<Record<Lang, string>>

export type VarietyId = 'khenaizi' | 'khalas' | 'barhi' | 'lulu' | 'fard'
export type Stage = 'kimri' | 'khalal' | 'rutab' | 'tamr'
export type Qty = 'limited' | 'plenty' | 'sold_out' | 'unknown'
export type Timing = 'now' | 'tomorrow' | 'this_week' | 'next_week' | 'two_weeks' | 'unknown'
export type Status = 'ripening' | 'ready' | 'sold_out' | 'off_season'
export type Intent = 'availability' | 'price' | 'pickup' | 'wholesale' | 'other'

export interface Summary {
  variety: VarietyId
  stage?: Stage
  qty: Qty
  timing: Timing
  status: Status
}

export interface Farm {
  id: string
  name: string
  nameAr: string
  farmer: string
  farmerAr: string
  area: string
  founded: number
  verified: boolean
  badges: string[]
  varieties: VarietyId[]
  responseTime: string
  seasons: number
  ordersFulfilled: number
  /** palms on the farm; an adopted palm gets a number from 1 to this */
  palms: number
}

export interface Audio {
  src?: string
  seconds: number
}

export type PostKind = 'harvest' | 'diary' | 'news' | 'offer' | 'live'

export interface Comment {
  id: string
  authorId: string
  authorName: string
  lang: Lang
  ts: number
  original: string
  translations: T
}

/** A post on the farm page. Harvest updates are one kind of post. */
export interface HarvestUpdate {
  id: string
  farmId: string
  ts: number
  kind: PostKind
  original: string
  originalLang: Lang
  translations: T
  audio?: Audio
  summary?: Summary
  /** free text not translated yet: the interpreter fills `translations` in */
  untranslated?: boolean
  photo?: string
  pinned?: boolean
  views?: number
  /** emoji → buyer ids */
  reactions?: Record<string, string[]>
  comments?: Comment[]
  /** for kind "live": the broadcast transcript */
  transcript?: string[]
}
export type Post = HarvestUpdate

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
 * on WhatsApp and gives it a number. The palm then follows the farmer's updates
 * through kimri, khalal, rutab and tamr, and 5 kg of its harvest is kept for the buyer.
 */
export interface Adoption {
  id: string
  buyerId: string
  farmId: string
  variety: VarietyId
  ts: number
  status: 'pending' | 'approved' | 'declined'
  decidedTs?: number
  /** the palm the farmer gave, 1…farm.palms */
  palm?: number
  pickup?: Pickup
}

export interface LiveSegment {
  id: string
  ts: number
  original: string
}
export interface LiveState {
  active: boolean
  source?: 'microphone' | 'simulated'
  startedAt: number
  interim: string
  segments: LiveSegment[]
  reactions: { id: string; emoji: string; buyerId: string }[]
  viewers: string[]
}

export interface Buyer {
  id: string
  name: string
  city: string
  lang: Lang
  langLabel: string
  waAlerts: boolean
}

export interface Follow {
  buyerId: string
  farmId: string
  source: 'nfc' | 'search'
  since: number
  alerts: VarietyId[]
}

export interface Conversation {
  id: string
  farmId: string
  buyerId: string
}

export interface Message {
  id: string
  convId: string
  sender: 'buyer' | 'farmer' | 'assistant' | 'system'
  ts: number
  original: string
  originalLang: Lang
  translations: T
  audio?: Audio
  channel: 'app' | 'whatsapp'
  orderId?: string
  /** for assistant messages: answered from data, or handed off to the farmer */
  aiKind?: 'answer' | 'handoff'
  /** true when no translation exists (free text typed in the demo) */
  untranslated?: boolean
}

export interface Order {
  id: string
  farmId: string
  buyerId: string
  variety: VarietyId
  kg: number
  pickup: PickupDay
  status: 'requested' | 'confirmed' | 'declined' | 'completed'
  ts: number
  reviewed?: boolean
}
export type PickupDay = 'thu' | 'fri' | 'sat'

export interface Review {
  id: string
  farmId: string
  buyerName: string
  rating: number
  text: T
  lang: Lang
  ts: number
}

export interface WaButton {
  id: string
  label: string
}

/** One bubble in the farmer's WhatsApp thread with the Nakhlati bot. */
export interface WaItem {
  id: string
  ts: number
  /** in = bot → farmer, out = farmer → bot */
  dir: 'in' | 'out'
  text: string
  /** small LTR header, e.g. who a forwarded question is from */
  from?: string
  hint?: string
  audio?: Audio
  buttons?: WaButton[]
  template?: boolean
  replyToWa?: string
  /** forwarded buyer question or order */
  link?: { convId: string; buyerId: string; intent?: Intent; orderId?: string }
  answered?: boolean
  /** a template that hides a question until the farmer opens it */
  hidden?: Omit<WaItem, 'id' | 'ts'>
  /** reply waiting for the farmer to pick a recipient */
  pendingReply?: { text: string; presetId?: string; audio?: Audio; known?: T }
  /** buyer free text waiting for the interpreter (shown untranslated until then) */
  pendingTr?: { from: Lang; original: string }
  /** a palm request: the buttons approve or decline this adoption */
  palmId?: string
}

export type LogKind =
  | 'store'
  | 'stt'
  | 'extract'
  | 'translate'
  | 'route'
  | 'whatsapp'
  | 'template'
  | 'assistant'
  | 'alert'
  | 'order'

export interface LogEntry {
  id: string
  ts: number
  kind: LogKind
  text: string
}

export interface Notification {
  id: string
  buyerId: string
  farmId: string
  ts: number
  text: T
  read: boolean
}

export type BuyerScreen = 'home' | 'feed' | 'explore' | 'farm' | 'chats' | 'orders' | 'palm'
/** '3d' is kept for old links: it scrolls the farm page to the grove. */
export type FarmTab = 'overview' | 'posts' | '3d' | 'reviews'

export interface BuyerUi {
  onboarded: boolean
  screen: BuyerScreen
  farmId: string
  farmTab: FarmTab
  convId?: string
}
