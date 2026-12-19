/** Shared film timing for browser playback and the standalone MP4 exporter. */
import narration from './narration.json'
import {
  at,
  CARD_LINES,
  SCENES,
  START,
  NEWS,
  NOTE,
  NEWS_MIC_AT,
  HARVEST_MIC_AT,
  NEWS_POST_AT,
  ENGLISH_AT,
} from './script'
import { voiceClip, type Sfx } from './sound'
export { SCENES, START, TOTAL } from './script'

// ---------------- Salem's voice notes ----------------

const NEWS_CLIP = voiceClip(NEWS.id)
const NOTE_CLIP = voiceClip(NOTE.id)
/** Salem holds the mic for as long as his recording lasts; the clip plays meanwhile. */
export const NEWS_REC: [number, number] = [
  at('news', NEWS_MIC_AT),
  at('news', NEWS_MIC_AT) + (NEWS_CLIP?.ms ?? 5000),
]
export const NOTE_REC: [number, number] = [
  at('voice', HARVEST_MIC_AT),
  at('voice', HARVEST_MIC_AT) + (NOTE_CLIP?.ms ?? 4000),
]
export const RECORDING = [NEWS_REC, NOTE_REC]
/** The narrator: every caption is also spoken, and the full-screen cards have a line of their own. */
const LINES = narration as Record<string, { src: string; ms: number }>
const NARRATION = [
  ...SCENES.flatMap((s) =>
    (s.captions ?? []).map(([ms, , key]) => ({ key, at: START[s.id] + ms })),
  ),
  ...CARD_LINES.map(([id, ms, key]) => ({ key, at: START[id] + ms })),
].flatMap(({ key, at: from }) =>
  LINES[key] ? [{ src: LINES[key].src, at: from, ms: LINES[key].ms }] : [],
)
export const VOICES = [
  ...(NEWS_CLIP
    ? [{ src: NEWS_CLIP.src, at: NEWS_REC[0], ms: NEWS_CLIP.ms }]
    : []),
  ...(NOTE_CLIP
    ? [{ src: NOTE_CLIP.src, at: NOTE_REC[0], ms: NOTE_CLIP.ms }]
    : []),
  ...NARRATION,
  {
    src: LINES.translatedHarvest.src,
    at: at('broadcast', ENGLISH_AT),
    ms: LINES.translatedHarvest.ms,
  },
]
// ---------------- the moments: taps, messages, sounds ----------------

/** Every tap on screen, so the finger and its sound land together. */
export const TAP = {
  token: at('token', 2500),
  follow: at('token', 5500),
  adoptBtn: at('adopt', 1500),
  barhi: at('adopt', 3800),
  ask: at('adopt', 5400),
  yes: at('approve', 1500),
  delivery: at('pickup', 2500),
  confirm: at('pickup', 3600),
}

export const SOUNDS: [number, Sfx][] = [
  ...Object.values(TAP).map((x) => [x, 'tap'] as [number, Sfx]),
  [at('token', 6000), 'whoosh'],
  [at('token', 7000), 'pop'],
  [NEWS_REC[0], 'rec'],
  [NEWS_REC[1] + 100, 'send'],
  [NEWS_REC[1] + 300, 'whoosh'],
  [at('news', 12200), 'whoosh'],
  [at('news', 13000), 'chime'],
  [at('news', NEWS_POST_AT + 600), 'pop'],
  [at('adopt', 6100), 'whoosh'],
  [at('adopt', 7200), 'pop'],
  [at('approve', 1900), 'whoosh'],
  [at('approve', 2400), 'pop'],
  [at('approve', 2700), 'chime'],
  [NOTE_REC[0], 'rec'],
  [NOTE_REC[1] + 100, 'send'],
  [NOTE_REC[1] + 300, 'whoosh'],
  [at('voice', 8400), 'tick'],
  [at('voice', 9100), 'tick'],
  [at('voice', 9800), 'tick'],
  [at('broadcast', 2000), 'whoosh'],
  [at('broadcast', 2800), 'chime'],
  [at('broadcast', 5000), 'pop'],
  [at('pickup', 4100), 'whoosh'],
  [at('pickup', 5200), 'pop'],
  [at('commands', 600), 'tick'],
  [at('commands', 1500), 'tick'],
  [at('commands', 2400), 'tick'],
  [at('commands', 3300), 'tick'],
]
