/**
 * The demo film: one farm, one buyer, one year, shown from both sides at once.
 * It follows the brief's year in Al Dhafra (December festival → between visits →
 * July harvest → the rest of the year) and its final demo flow: tap the token,
 * the farm opens, the farmer's update goes through the assistant, the buyer asks
 * what is available. The 3D grove of the brief is replaced by the adopted palm.
 * Around that story it shows the rest of the platform: voice commands that run the
 * farm page (offer, live, reply), orders and verified reviews, and the co-op view.
 *
 * Edit the words here; timings are in milliseconds from the start of each scene.
 */
import { extractSummary } from '../data/extract'
import { COMMAND_PRESETS, LIVE_SCRIPT } from '../data/phrases'
import { FARMS, UPDATES } from '../data/seed'

export type SceneId =
  | 'intro'
  | 'token'
  | 'offer'
  | 'live'
  | 'adopt'
  | 'approve'
  | 'voice'
  | 'broadcast'
  | 'ask'
  | 'pickup'
  | 'reply'
  | 'order'
  | 'coop'
  | 'commands'
  | 'outro'

export interface Scene {
  id: SceneId
  ms: number
  chapter: number
  caption?: string
}

export const CHAPTERS = [
  { title: 'Nakhlati', when: '' },
  { title: 'Liwa Festival', when: 'December' },
  { title: 'Between visits', when: 'January – June' },
  { title: 'Harvest', when: 'July' },
  { title: 'All year', when: 'October and after' },
]

export const SCENES: Scene[] = [
  { id: 'intro', ms: 6500, chapter: 0 },
  {
    id: 'token',
    ms: 8000,
    chapter: 1,
    caption: 'At Liwa Festival Anna taps Oasis Farm’s token. The farm’s page opens on her phone and she follows it. No app, no account.',
  },
  {
    id: 'offer',
    ms: 9500,
    chapter: 2,
    caption: 'Salem never opens a website. “Post an offer” in a voice note, and the assistant writes the post and sends it to every follower.',
  },
  {
    id: 'live',
    ms: 9500,
    chapter: 2,
    caption: '“Go live from the farm.” Salem talks from the grove in Emirati Arabic; Anna reads it in English as it is said.',
  },
  {
    id: 'adopt',
    ms: 8000,
    chapter: 2,
    caption: 'Anna adopts a palm. She picks Barhi, and the request reaches Salem on WhatsApp, in Arabic.',
  },
  {
    id: 'approve',
    ms: 7000,
    chapter: 2,
    caption: 'One tap from Salem. Palm #46 is hers, and it will change with every update from the farm.',
  },
  {
    id: 'voice',
    ms: 9000,
    chapter: 3,
    caption: 'July. A four-second voice note in Emirati Arabic. The assistant writes it down and picks out what matters.',
  },
  {
    id: 'broadcast',
    ms: 9000,
    chapter: 3,
    caption: 'Every follower gets it in their own language. On Anna’s phone, palm #46 turns ripe and her 5 kg is boxed.',
  },
  {
    id: 'ask',
    ms: 8000,
    chapter: 3,
    caption: 'She asks what’s ready. The assistant answers from Salem’s own update, so nobody stops work to reply.',
  },
  {
    id: 'pickup',
    ms: 8000,
    chapter: 3,
    caption: 'She chooses delivery to Dubai. Salem sees who, what and where, without leaving WhatsApp.',
  },
  {
    id: 'reply',
    ms: 10000,
    chapter: 3,
    caption: 'A question only Salem can answer goes to him in Arabic. “Tell Anna …” — and the answer reaches her, in English.',
  },
  {
    id: 'order',
    ms: 10000,
    chapter: 4,
    caption: 'In October Anna orders again. Salem confirms with one tap; her review becomes a verified one on the farm page.',
  },
  {
    id: 'coop',
    ms: 7500,
    chapter: 4,
    caption: 'The same voice notes feed the Al Dhafra co-op: what is ripe where, across every farm.',
  },
  {
    id: 'commands',
    ms: 9000,
    chapter: 4,
    caption: 'Everything on the farm page can be done this way: a few words in dialect, and the assistant does the rest.',
  },
  { id: 'outro', ms: 9000, chapter: 4 },
]

/** Where each scene starts on the film's clock. */
export const START = (() => {
  const out = {} as Record<SceneId, number>
  let t = 0
  for (const s of SCENES) {
    out[s.id] = t
    t += s.ms
  }
  return out
})()
export const TOTAL = SCENES.reduce((a, s) => a + s.ms, 0)

/** A moment in the film: `at('adopt', 3000)` is three seconds into the adopt scene. */
export const at = (id: SceneId, ms = 0) => START[id] + ms

export function sceneAt(t: number): Scene {
  let s = SCENES[0]
  for (const x of SCENES) if (t >= START[x.id]) s = x
  return s
}

// ---------- the story's data, taken from the platform's own seed ----------

export const FARM = FARMS.find((f) => f.id === 'oasis')!
export const PALM_NO = 46
export const FOLLOWERS = 214

/** Salem's July voice note: the same update the platform seeds, run through the same extractor. */
const barhi = UPDATES.find((u) => u.id === 'h6')!
export const NOTE = {
  ar: barhi.translations['ar-AE']!,
  en: barhi.translations.en!,
  egy: barhi.translations['ar-EG']!,
  hi: barhi.translations.hi!,
  seconds: barhi.audio?.seconds ?? 4,
}
export const SUMMARY = extractSummary(NOTE.ar)!
export const QUESTION = 'What’s ready this week?'

/** The voice commands, taken from the platform's own command presets. */
const cmd = (id: string) => COMMAND_PRESETS.find((p) => p.id === id)!
export const OFFER = cmd('c_offer')
export const LIVE = cmd('c_live')
export const REPLY = cmd('c_reply')
export const LIVE_LINES = LIVE_SCRIPT.slice(0, 3)
export const DAY_Q = { en: 'Which day will my box arrive?', ar: 'أي يوم بيوصل صندوقي؟' }
export const REVIEW = 'The Barhi from our palm was the best we’ve had. See you in December!'

/** The co-op's view on the demo day, from the same seeded updates the site starts with. */
export const COOP_VARIETIES = ['khenaizi', 'khalas', 'barhi', 'lulu', 'fard'] as const
export const COOP = FARMS.map((f) => ({
  farm: f,
  cells: COOP_VARIETIES.map((v) => {
    if (!f.varieties.includes(v)) return null
    const last = UPDATES.filter((u) => u.farmId === f.id && u.summary?.variety === v).sort((a, b) => b.ts - a.ts)[0]
    return last?.summary?.status ?? 'off_season'
  }),
}))
