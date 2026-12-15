/**
 * The film's sound. Effects are synthesised with Web Audio (no files to license or
 * load); Salem's voice is the recorded Emirati narration of the same seeded updates
 * the site plays, and the narrator's lines are ElevenLabs recordings of the captions. Everything follows the film's clock: an effect fires when the clock
 * passes its moment while playing, and a voice clip plays from wherever the clock is.
 */
import audio from '../data/update-audio.json'

export type Sfx = 'tap' | 'pop' | 'send' | 'chime' | 'whoosh' | 'rec' | 'tick'

let ctx: AudioContext | null = null
let master: GainNode | null = null
let muted = false

/** Must run inside a click: browsers only allow sound after the viewer asks for it. */
export function unlockSound() {
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = muted ? 0 : 0.4
    master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') void ctx.resume()
}

export function setMuted(m: boolean) {
  muted = m
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.4, ctx.currentTime, 0.02)
  for (const v of voices.values()) v.muted = m
}

function tone(freq: number, start: number, dur: number, vol: number, type: OscillatorType = 'sine', to?: number) {
  if (!ctx || !master) return
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, start)
  if (to) o.frequency.exponentialRampToValueAtTime(to, start + dur)
  g.gain.setValueAtTime(0.0001, start)
  g.gain.exponentialRampToValueAtTime(vol, start + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  o.connect(g).connect(master)
  o.start(start)
  o.stop(start + dur + 0.02)
}

function noise(start: number, dur: number, vol: number, from: number, to: number) {
  if (!ctx || !master) return
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const src = ctx.createBufferSource()
  src.buffer = buf
  const f = ctx.createBiquadFilter()
  f.type = 'bandpass'
  f.Q.value = 1.2
  f.frequency.setValueAtTime(from, start)
  f.frequency.exponentialRampToValueAtTime(to, start + dur)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, start)
  g.gain.exponentialRampToValueAtTime(vol, start + dur * 0.4)
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  src.connect(f).connect(g).connect(master)
  src.start(start)
}

export function play(s: Sfx) {
  if (!ctx || muted) return
  const t = ctx.currentTime + 0.01
  switch (s) {
    case 'tap': // a soft finger tap on glass
      noise(t, 0.05, 0.35, 2400, 1800)
      tone(220, t, 0.06, 0.12, 'sine', 140)
      break
    case 'pop': // a message arrives
      tone(740, t, 0.09, 0.22, 'sine', 980)
      tone(1180, t + 0.08, 0.12, 0.16)
      break
    case 'send': // a voice note goes out
      tone(520, t, 0.16, 0.18, 'sine', 1040)
      break
    case 'chime': // a notification on the buyer's phone
      tone(1046, t, 0.5, 0.16, 'triangle')
      tone(1568, t + 0.12, 0.7, 0.12, 'triangle')
      break
    case 'whoosh': // a message crossing between the phones
      noise(t, 0.6, 0.1, 500, 3200)
      break
    case 'rec': // the mic starts recording
      tone(880, t, 0.08, 0.14, 'square')
      break
    case 'tick': // the assistant picks out a detail
      tone(1320, t, 0.06, 0.08, 'sine')
      break
  }
}

// ---------- Salem's voice ----------

type Recordings = Record<string, Record<string, { src: string; seconds: number }>>
const voices = new Map<string, HTMLAudioElement>()

/** Salem's recording of a seeded update, in Emirati Arabic. */
export function voiceClip(updateId: string) {
  const clip = (audio as Recordings)[updateId]?.['ar-AE']
  return clip ? { src: clip.src, ms: Math.round(clip.seconds * 1000) } : undefined
}

export function preloadVoice(src: string) {
  if (voices.has(src)) return
  const el = new Audio(src)
  el.preload = 'auto'
  el.muted = muted
  voices.set(src, el)
}

/**
 * Keeps the voice in step with the clock: inside a clip's window and playing, the clip
 * plays from the matching point; anywhere else, or paused, it is silent.
 */
export function syncVoices(t: number, playing: boolean, clips: { src: string; at: number; ms: number }[]) {
  for (const c of clips) {
    const el = voices.get(c.src)
    if (!el) continue
    const inside = t >= c.at && t < c.at + c.ms
    if (playing && inside) {
      const want = (t - c.at) / 1000
      if (el.paused) {
        el.currentTime = want
        void el.play().catch(() => {})
      } else if (Math.abs(el.currentTime - want) > 0.4) el.currentTime = want
    } else if (!el.paused) el.pause()
  }
}
