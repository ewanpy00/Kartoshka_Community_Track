/**
 * The demo film, in two parts.
 * 1. The story, on two phones: the problem (after Liwa Festival, visitor and farmer lose
 *    touch), then one year in which Anna follows Salem's family, hears his updates in
 *    English, orders his ripe Barhi and adopts a palm for her share every season. Salem
 *    only ever speaks on WhatsApp, which is what is new, and the film says so.
 * 2. A quick tour of the real app pages where Anna finds those features: updates,
 *    the family page, her palm and the 3D grove.
 *
 * Edit the words here; timings are in milliseconds from the start of each scene.
 */
import narration from './narration.json'
import { extractSummary } from '../data/extract'
import { FARMER_PRESETS } from '../data/phrases'
import { FARMS, UPDATES } from '../data/seed'

export type SceneId =
  | 'intro'
  | 'promise'
  | 'token'
  | 'news'
  | 'adopt'
  | 'approve'
  | 'voice'
  | 'broadcast'
  | 'pickup'
  | 'commands'
  | 'outro'
  | 'feed'
  | 'platform'
  | 'palm'
  | 'grove'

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
  { title: 'Her own palm', when: 'Every season' },
  { title: 'In the app', when: 'Anna’s view' },
]

/**
 * One idea per moment, slow enough to follow: each line is spoken and shown, and the
 * screens show only what that line talks about. The narrator never talks over Salem:
 * she introduces a voice note, then he speaks.
 */
export const NEWS_MIC_AT = narration.news1.ms + 400
export const NEWS_POST_AT = NEWS_MIC_AT + 5060 + 450
export const HARVEST_MIC_AT = narration.voice1.ms + 400
export const HARVEST_POST_AT = HARVEST_MIC_AT + 3850 + 450
export const ENGLISH_AT = narration.broadcast1.ms + 450
export const GROVE_UPDATE_AT = narration.grove.ms + 900

const line = (key: keyof typeof narration) => narration[key].text
// Timings include a short reading beat after the last spoken word.
const scenes: Scene[] = [
  { id: 'intro', ms: 7600, chapter: 0 },
  { id: 'promise', ms: 7400, chapter: 0 },
  {
    id: 'token',
    ms: 8700,
    chapter: 1,
    captions: [
      [0, line('token1'), 'token1'],
      [4300, line('token2'), 'token2'],
    ],
  },
  {
    id: 'news',
    ms: 0,
    chapter: 2,
    captions: [
      [0, line('news1'), 'news1'],
      [NEWS_POST_AT, line('news2'), 'news2'],
    ],
  },
  {
    id: 'voice',
    ms: 0,
    chapter: 3,
    captions: [
      [0, line('voice1'), 'voice1'],
      [HARVEST_POST_AT, line('voice2'), 'voice2'],
    ],
  },
  {
    id: 'broadcast',
    ms: ENGLISH_AT + narration.translatedHarvest.ms + 850,
    chapter: 3,
    captions: [[0, line('broadcast1'), 'broadcast1']],
  },
  {
    id: 'pickup',
    ms: 7800,
    chapter: 3,
    captions: [
      [0, line('pickup1'), 'pickup1'],
      [Math.max(4000, narration.pickup1.ms + 400), line('pickup2'), 'pickup2'],
    ],
  },
  {
    id: 'adopt',
    ms: 10400,
    chapter: 4,
    captions: [
      [0, line('adopt1'), 'adopt1'],
      [Math.max(7100, narration.adopt1.ms + 400), line('adopt2'), 'adopt2'],
    ],
  },
  {
    id: 'approve',
    ms: 6000,
    chapter: 4,
    captions: [[0, line('approve'), 'approve']],
  },
  {
    id: 'commands',
    ms: 7000,
    chapter: 4,
    captions: [[0, line('commands'), 'commands']],
  },
  {
    id: 'feed',
    ms: 8000,
    chapter: 5,
    captions: [[0, line('feed1'), 'feed1']],
  },
  {
    id: 'platform',
    ms: 7500,
    chapter: 5,
    captions: [[0, line('platform1'), 'platform1']],
  },
  {
    id: 'palm',
    ms: 7500,
    chapter: 5,
    captions: [[0, line('palm1'), 'palm1']],
  },
  {
    id: 'grove',
    ms: 12000,
    chapter: 5,
    captions: [
      [0, line('grove'), 'grove'],
      [GROVE_UPDATE_AT, line('grove2'), 'grove2'],
    ],
  },
  { id: 'outro', ms: 8500, chapter: 5 },
]
export const SCENES: Scene[] = scenes.map((scene) => ({
  ...scene,
  ms: Math.max(
    scene.ms,
    ...(scene.captions ?? []).map(
      ([from, , key]) =>
        from + (narration as Record<string, { ms: number }>)[key].ms + 550,
    ),
    ...(['intro', 'promise', 'outro'].includes(scene.id)
      ? [(narration as Record<string, { ms: number }>)[scene.id].ms + 900]
      : []),
  ),
}))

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
const said = (id: string) =>
  FARMER_PRESETS.find((p) => p.id === id)!.t['ar-AE']!
export const COMING = said('u_khalas')
export const SOLD_OUT = said('u_barhi')
