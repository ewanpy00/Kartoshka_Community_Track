/** Regenerate the demo narrator through the existing OpenRouter speech engine. */
import { createHash } from 'node:crypto'
import { readFile, writeFile, mkdir, unlink } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
import { LanguageEngine } from '../server/language/engine.ts'
import { loadEnvironment } from '../server/whatsapp/config.ts'
const root = fileURLToPath(new URL('../', import.meta.url))
loadEnvironment(root)
const run = promisify(execFile)
const manifestPath = root + 'src/film/narration.json'
const old = JSON.parse(await readFile(manifestPath, 'utf8'))
const only = process.argv.find(arg => arg.startsWith('--only='))?.slice(7).split(',')
const force = process.argv.includes('--force')
const focusedTakes: Record<string, {spokenText: string; direction: string}> = {
  intro: { spokenText: 'At ليوا festival, Anna buys dates from سالم, a farmer in الظفرة.', direction: 'Keep festival in natural English: FEH-stuh-vuhl, three light syllables, stress only FEH. ليوا is native Emirati Arabic, exactly two syllables LEE-waa; no extra oo syllable. سالم stays native Saa-lim. الظفرة uses Arabic ظ. Keep Anna unchanged.' },
  outro: { spokenText: 'Anna met سالم at one festival. Now she hears his voice all year, and every season, a share of his harvest is hers. All سالم ever did was speak on WhatsApp. That is نخلتي.', direction: 'Say ليوا naturally as a UAE place name: exactly two syllables LEE-waa, a smooth long ee followed by waa. No LYE, no lee-OO-wah, no extra syllable. نخلتي keeps its native Arabic kh sound and natural nakh-la-tee pronunciation.' },
}
const changes: Record<string, string> = {
  intro: 'At Liwa Festival, Anna buys dates from Salem, a farmer in Al Dhafra.',
  promise:
    'This is a real problem in Al Dhafra: when the festival ends, farmers and visitors lose touch. Salem speaks the Emirati dialect on WhatsApp, and Anna reads English. Nakhlati connects them, all year.',
  broadcast1:
    'Every follower hears it in their own language, and even their own dialect. For Anna, that is English.',
  pickup1: 'So Anna orders five kilos straight from the family.',
  pickup2: 'Her order reaches Salem on WhatsApp, in Arabic. He has no shop to run.',
  adopt1:
    'Next, she wants her own share. Anna asks to adopt one Barhi palm, so its dates are set aside for her every harvest.',
  approve:
    'One tap, and palm 46 is Anna’s. Every season, she follows it and collects her share.',
  commands:
    'This is a new approach: Salem never opens an app or a dashboard. His voice notes, in the Emirati dialect, run his updates, orders and palms.',
  feed1:
    'Now, a quick look at the Nakhlati app. In Farms I follow, Anna reads and replays every update from Salem.',
  platform1:
    'On the farm page, she sees what is ready this week, and the button to adopt a palm.',
  palm1:
    'Her palm has its own page: its stage in the season, Salem’s notes, and her share.',
  grove: 'And in the 3D grove, Anna walks the path between Salem’s palms.',
  outro: 'Anna met Salem at one festival. Now she hears his voice all year, and every season, a share of his harvest is hers. All Salem ever did was speak on WhatsApp. That is Nakhlati.',
  token2: 'The farm’s page opens. One tap, and she follows the family.',
  news2: 'His update appears directly in Anna’s app.',
}
const texts: Record<string, string> = {
  ...Object.fromEntries(
    Object.entries(old).map(([k, v]) => [k, (v as { text: string }).text]),
  ),
  ...changes,
}
// A single consistent narrator, while preserving the existing Emirati farmer recordings.
const engine = new LanguageEngine()
const directory = root + 'public/audio/narration/story-v3/'
await mkdir(directory, { recursive: true })
for (const [key, text] of Object.entries(texts)) {
  if (only && !only.includes(key)) continue
  const spokenText = focusedTakes[key]?.spokenText ?? text
    .replace(/\bAl Dhafra\b/g, 'الظَّفْرَة')
    .replace(/\bSalem(?:’s|'s)\b/g, 'سَالِم’s')
    .replace(/\bSalem\b/g, 'سَالِم')
    .replace(/\bNakhlati\b/g, 'نَخْلَتِي')
    .replace(/\bLiwa\b/g, 'لِيوَا')
    .replace(/\bBarhi\b/g, 'بَرْحِي')
  const signature = createHash('sha256')
    .update(
      JSON.stringify([
        spokenText,
        focusedTakes[key] ? ['focused-pronunciation-v2', focusedTakes[key].direction] : 'native-arabic-names-v1',
        process.env.OPENROUTER_TTS_MODEL,
      ]),
    )
    .digest('hex')
    .slice(0, 12)
  if (!force && old[key]?.text === text && old[key]?.signature === signature) continue
  const extraDirection = focusedTakes[key]?.direction ?? ''
  const audio = await engine.speech(spokenText, {
    language: 'en',
    voice: 'Kore',
    accent:
      'Natural English with native Emirati Arabic names; Anna stays English.',
    delivery:
      'Warm, calm bilingual female narrator, natural English sentences with native UAE Arabic pronunciation for the Arabic names exactly as supplied. سالم is Saa-lim, never Say-lem. نخلتي is nakh-la-tee, with the Arabic خ, not an English k. ليوا is Lee-waa. الظفرة uses Arabic ظ. Keep Anna as Anna. Do not translate or repeat names. Do not announce the language switch. Gentle even pace, no music or dramatic acting. Read only supplied words.' + ' ' + extraDirection,
  })
  const temporary = directory + key + '.wav'
  const output = directory + key + '-' + signature + '.mp3'
  await writeFile(temporary, Buffer.from(audio.data, 'base64'))
  await run('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-i',
    temporary,
    '-codec:a',
    'libmp3lame',
    '-b:a',
    '96k',
    output,
  ])
  const result = await run('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'format=duration',
    '-of',
    'default=noprint_wrappers=1:nokey=1',
    output,
  ])
  old[key] = {
    text,
    src: '/audio/narration/story-v3/' + key + '-' + signature + '.mp3',
    spokenText,
    signature,
    ms: Math.ceil(Number(result.stdout.trim()) * 1000),
    voice: 'Kore',
    model: audio.model,
  }
  await writeFile(manifestPath, JSON.stringify(old, null, 2) + '\n')
  await unlink(temporary)
  console.log(key + ': ' + old[key].ms + 'ms')
}
