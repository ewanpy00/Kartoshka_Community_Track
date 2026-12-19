/**
 * The film's sound. Effects are synthesised with Web Audio (no files to license or
 * load); Salem's voice is the recorded Emirati narration of the same seeded updates
 * the site plays, and the narrator's lines are generated recordings of the captions.
 * Everything follows the film's clock: an effect fires when the clock passes its moment
 * while playing, and a voice clip plays from wherever the clock is.
 *
 * Voices go through Web Audio too, not <audio> elements: the audio context is unlocked
 * by the Play click, while an <audio> element started later by the clock is blocked as
 * autoplay by stricter browsers (Brave, Safari).
 */
import audio from '../data/update-audio.json'

export type Sfx = 'tap' | 'pop' | 'send' | 'chime' | 'whoosh' | 'rec' | 'tick'

let ctx: AudioContext | null = null
/** Effects, kept under the voices. */
let master: GainNode | null = null
/** Salem and the narrator. */
let voiceBus: GainNode | null = null
let muted = false
const SFX_LEVEL = 0.4

function context() {
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = muted ? 0 : SFX_LEVEL
    master.connect(ctx.destination)
    voiceBus = ctx.createGain()
    voiceBus.gain.value = muted ? 0 : 1
    voiceBus.connect(ctx.destination)
  }
  return ctx
}

/** Must run inside a click: browsers only allow sound after the viewer asks for it. */
export function unlockSound() {
  const c = context()
  if (c.state !== 'running') void c.resume()
}

export function setMuted(m: boolean) {
  muted = m
  if (!ctx || !master || !voiceBus) return
  master.gain.setTargetAtTime(m ? 0 : SFX_LEVEL, ctx.currentTime, 0.02)
  voiceBus.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.02)
}

/** Shared effects for live playback and the offline MP4 soundtrack. */
export function scheduleEffect(
  ctx: BaseAudioContext,
  master: AudioNode,
  s: Sfx,
  t: number,
) {
  function tone(
    freq: number,
    start: number,
    dur: number,
    vol: number,
    type: OscillatorType = 'sine',
    to?: number,
  ) {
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

  function noise(
    start: number,
    dur: number,
    vol: number,
    from: number,
    to: number,
  ) {
    const buf = ctx.createBuffer(
      1,
      Math.ceil(ctx.sampleRate * dur),
      ctx.sampleRate,
    )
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

export function play(s: Sfx) {
  if (!ctx || muted || !master) return
  scheduleEffect(ctx, master, s, ctx.currentTime + 0.01)
}

// ---------- Salem's voice ----------

type Recordings = Record<
  string,
  Record<string, { src: string; seconds: number }>
>

/** Salem's recording of a seeded update, in Emirati Arabic. */
export function voiceClip(updateId: string) {
  const clip = (audio as Recordings)[updateId]?.['ar-AE']
  return clip
    ? { src: clip.src, ms: Math.round(clip.seconds * 1000) }
    : undefined
}

/** Decoded recordings, ready to play at once and from any point. */
const buffers = new Map<string, AudioBuffer>()
const loading = new Set<string>()

export function preloadVoice(src: string) {
  if (buffers.has(src) || loading.has(src)) return
  loading.add(src)
  fetch(src)
    .then((r) => r.arrayBuffer())
    .then((data) => context().decodeAudioData(data))
    .then((buf) => buffers.set(src, buf))
    .catch(() => {})
    .finally(() => loading.delete(src))
}

/** What is sounding now: the source, and the clock time its clip starts at. */
const playingNow = new Map<
  string,
  {
    node: AudioBufferSourceNode
    startedAt: number
    offset: number
    clipAt: number
  }
>()

function stop(src: string) {
  const p = playingNow.get(src)
  if (!p) return
  playingNow.delete(src)
  try {
    p.node.stop()
  } catch {
    /* already ended */
  }
}

/**
 * Keeps the voices in step with the clock: inside a clip's window and playing, the clip
 * plays from the matching point; anywhere else, or paused, it is silent.
 */
export function syncVoices(
  t: number,
  playing: boolean,
  clips: { src: string; at: number; ms: number }[],
) {
  for (const c of clips) {
    const inside = t >= c.at && t < c.at + c.ms
    const key = `${c.src}@${c.at}`
    if (!playing || !inside || !ctx || ctx.state !== 'running' || !voiceBus) {
      stop(key)
      continue
    }
    const buf = buffers.get(c.src)
    if (!buf) continue
    const want = (t - c.at) / 1000
    if (want > buf.duration - 0.05) continue
    const now = playingNow.get(key)
    if (now) {
      const at = now.offset + (ctx.currentTime - now.startedAt)
      if (Math.abs(at - want) < 0.35) continue
      stop(key)
    }
    const node = ctx.createBufferSource()
    node.buffer = buf
    node.connect(voiceBus)
    node.start(0, Math.min(want, buf.duration))
    node.onended = () => {
      if (playingNow.get(key)?.node === node) playingNow.delete(key)
    }
    playingNow.set(key, {
      node,
      startedAt: ctx.currentTime,
      offset: want,
      clipAt: c.at,
    })
  }
}
