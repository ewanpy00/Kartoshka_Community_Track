/**
 * The demo film: one farm, one buyer, one year, shown from both sides at once.
 * It follows the brief's year in Al Dhafra (December festival → between visits →
 * July harvest → the rest of the year) and its final demo flow: tap the token,
 * the farm opens, the farmer's update goes through the assistant, the buyer asks
 * what is available. The 3D grove of the brief is replaced by the adopted palm.
 * Around that story it shows that the farmer runs the family page by voice alone.
 *
 * Edit the words here; timings are in milliseconds from the start of each scene.
 */
import { extractSummary } from '../data/extract'
import { FARMER_PRESETS } from '../data/phrases'
import { FARMS, UPDATES } from '../data/seed'

export type SceneId = 'intro' | 'promise' | 'token' | 'news' | 'adopt' | 'approve' | 'voice' | 'broadcast' | 'pickup' | 'commands' | 'outro'

export interface Scene {
  id: SceneId
  ms: number
  chapter: number
  /**
   * What the narrator says, and from when (ms into the scene): one short line at a time,
   * shown as the caption and spoken by the narrator (`narration.json`, keyed by the third item).
   */
  captions?: [number, string, string][]
}

export const CHAPTERS = [
  { title: 'Nakhlati', when: '' },
  { title: 'Liwa Festival', when: 'December' },
  { title: 'Between visits', when: 'January – June' },
  { title: 'Harvest', when: 'July' },
  { title: 'All year', when: 'By voice' },
]

/**
 * One idea per moment, slow enough to follow: each line is spoken and shown, and the
 * screens show only what that line talks about. The narrator never talks over Salem:
 * she introduces a voice note, then he speaks.
 */
export const SCENES: Scene[] = [
  { id: 'intro', ms: 10000, chapter: 0 },
  { id: 'promise', ms: 7500, chapter: 0 },
  {
    id: 'token',
    ms: 10000,
    chapter: 1,
    captions: [
      [0, 'At Liwa Festival, Anna scans the farm’s token.', 'token1'],
      [4300, 'The family’s page opens. One tap, and she follows them.', 'token2'],
    ],
  },
  {
    id: 'news',
    ms: 16500,
    chapter: 2,
    captions: [
      [0, 'Salem never opens a website. He just sends a voice note.', 'news1'],
      [9800, 'The assistant posts it for every follower, in their own language.', 'news2'],
    ],
  },
  {
    id: 'adopt',
    ms: 11000,
    chapter: 2,
    captions: [
      [0, 'Anna wants to be closer, so she adopts a palm on the farm.', 'adopt1'],
      [6000, 'Her request reaches Salem on WhatsApp, in Arabic.', 'adopt2'],
    ],
  },
  {
    id: 'approve',
    ms: 9000,
    chapter: 2,
    captions: [[0, 'One tap from Salem, and palm #46 is hers.', 'approve']],
  },
  {
    id: 'voice',
    ms: 13500,
    chapter: 3,
    captions: [
      [0, 'July. Another voice note from Salem.', 'voice1'],
      [7800, 'The assistant hears which dates, how ripe, and when.', 'voice2'],
    ],
  },
  {
    id: 'broadcast',
    ms: 11000,
    chapter: 3,
    captions: [
      [0, 'Every follower reads it in their own language.', 'broadcast1'],
      [3800, 'On Anna’s phone, her palm is ripe, and her dates are set aside.', 'broadcast2'],
    ],
  },
  {
    id: 'pickup',
    ms: 10000,
    chapter: 3,
    captions: [
      [0, 'Anna chooses how to get her dates.', 'pickup1'],
      [4200, 'Salem sees it on WhatsApp. Nothing else to check.', 'pickup2'],
    ],
  },
  {
    id: 'commands',
    ms: 11000,
    chapter: 4,
    captions: [[0, 'That’s the whole farm page. Salem speaks, and the assistant does the rest.', 'commands']],
  },
  { id: 'outro', ms: 9000, chapter: 4 },
]

/** Narrator lines over the full-screen cards, which have no caption: [scene, ms into it, line]. */
export const CARD_LINES: [SceneId, number, string][] = [
  ['intro', 400, 'intro'],
  ['promise', 300, 'promise'],
  ['outro', 300, 'outro'],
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
  id: barhi.id,
  ar: barhi.translations['ar-AE']!,
  en: barhi.translations.en!,
  egy: barhi.translations['ar-EG']!,
  hi: barhi.translations.hi!,
  seconds: barhi.audio?.seconds ?? 4,
}
export const SUMMARY = extractSummary(NOTE.ar)!
export const QUESTION = 'What’s ready this week?'

/** Salem's March voice note for his followers: another seeded update, with its recording. */
const pollination = UPDATES.find((u) => u.id === 'h4')!
export const NEWS = {
  id: pollination.id,
  ar: pollination.translations['ar-AE']!,
  en: pollination.translations.en!,
}

/** Other things Salem says, from the platform's phrasebook. */
const said = (id: string) => FARMER_PRESETS.find((p) => p.id === id)!.t['ar-AE']!
export const COMING = said('u_khalas')
export const SOLD_OUT = said('u_barhi')

