import { createHash, randomUUID } from 'node:crypto'
import { readFile, mkdir, writeFile, rename, unlink, access, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
import { createServer } from 'vite'
import { LanguageEngine, type LanguageTarget } from '../server/language/engine.ts'
import { loadEnvironment } from '../server/whatsapp/config.ts'

const root = fileURLToPath(new URL('../', import.meta.url))
loadEnvironment(root)
const model = process.env.OPENROUTER_TTS_MODEL
const voice = process.env.OPENROUTER_UPDATE_TTS_VOICE ?? 'Algenib'
if (!model || !process.env.OPENROUTER_API_KEY) throw new Error('Configure OpenRouter TTS and API key in platform/.env.local')
const targets: Record<string, LanguageTarget> = {
  'ar-AE': {
    language: 'ar',
    dialect: 'ar-AE',
    accent: 'Authentic local Emirati Arabic from Al Dhafra, UAE',
    voice,
    delivery:
      'Speak as an elderly Emirati man, around 70 years old, sharing a short harvest voice note with neighbours. Use a low masculine register, a gently weathered gravelly voice, a warm calm conversational tone, unhurried pacing and natural small pauses. Maintain authentic UAE local dialect and pronunciation. Do not use a female or youthful voice, Egyptian or Levantine pronunciation, formal newsreader Arabic, exaggerated theatrical frailty, music, sound effects, introductions or added words. Read the supplied Emirati text exactly.',
  },
}

interface Clip {
  text: string
  src: string
  seconds: number
  model: string
  voice: string
  delivery?: string
  signature: string
}
type Manifest = Record<string, Record<string, Clip>>
const manifestPath = join(root, 'src/data/update-audio.json')
const audioDirectory = join(root, 'public/audio/updates')
let manifest: Manifest = {}
try {
  manifest = JSON.parse(await readFile(manifestPath, 'utf8')) as Manifest
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
}
const force = process.argv.includes('--force')
const run = promisify(execFile)
await run('ffmpeg', ['-version'])
await run('ffprobe', ['-version'])
const server = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false }, logLevel: 'error' })
let updates: { id: string; original: string; originalLang: string; translations: Record<string, string> }[]
try {
  updates = (await server.ssrLoadModule('/src/data/seed.ts')).UPDATES
} finally {
  await server.close()
}
const selection = JSON.parse(await readFile(join(root, 'config/update-audio.json'), 'utf8')) as { update_ids: string[] }
if (
  !Array.isArray(selection.update_ids) ||
  new Set(selection.update_ids).size !== selection.update_ids.length ||
  selection.update_ids.some((id) => typeof id !== 'string' || !updates.some((update) => update.id === id))
)
  throw new Error('Update-audio selection contains invalid or duplicate update IDs')
const selectedIds = new Set(selection.update_ids)
await mkdir(audioDirectory, { recursive: true })
const jobs = updates
  .filter((update) => selectedIds.has(update.id))
  .flatMap((update) =>
    Object.entries(targets).map(([lang, target]) => ({
      id: update.id,
      lang,
      target,
      text: update.translations[lang] ?? (update.originalLang === lang ? update.original : ''),
    }))
  )
  .filter((job) => job.text)
const engine = new LanguageEngine()
let completed = 0
let failed = 0
// Keep one Emirati narration per sample update.
manifest = Object.fromEntries(
  Object.entries(manifest)
    .filter(([id]) => selectedIds.has(id))
    .map(([id, clips]) => [id, clips['ar-AE'] ? { 'ar-AE': clips['ar-AE'] } : {}])
)
console.log(`Generating ${jobs.length} update recordings with ${model}, voice ${voice}.`)
async function saveManifest() {
  const temporary = `${manifestPath}.${randomUUID()}.tmp`
  await writeFile(temporary, JSON.stringify(manifest, null, 2) + '\n')
  await rename(temporary, manifestPath)
}
// A single paid request at a time keeps retries and resumable manifest writes deterministic.
for (const job of jobs) {
  const signature = createHash('sha256')
    .update(JSON.stringify([job.text, job.target, model]))
    .digest('hex')
    .slice(0, 16)
  const cached = manifest[job.id]?.[job.lang]
  if (!force && cached?.signature === signature) {
    try {
      await access(join(root, 'public', cached.src))
      completed++
      console.log(`[${completed}/${jobs.length}] ${job.id}/${job.lang}: already generated`)
      continue
    } catch {}
  }
  const filename = `${job.id}-${job.lang}-${signature}${force ? `-${Date.now()}` : ''}.mp3`
  const output = join(audioDirectory, filename)
  const temporaryWav = join(audioDirectory, `.${randomUUID()}.wav`)
  try {
    const audio = await engine.speech(job.text, job.target)
    await writeFile(temporaryWav, Buffer.from(audio.data, 'base64'))
    await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', temporaryWav, '-codec:a', 'libmp3lame', '-b:a', '96k', output])
    const duration = await run('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      output,
    ])
    const seconds = Number(duration.stdout.trim())
    if (!Number.isFinite(seconds) || seconds <= 0) throw new Error('Generated audio has no playable duration')
    manifest[job.id] ??= {}
    manifest[job.id][job.lang] = {
      text: job.text,
      src: `/audio/updates/${filename}`,
      seconds,
      model,
      voice,
      delivery: job.target.delivery,
      signature,
    }
    await saveManifest()
    completed++
    console.log(`[${completed}/${jobs.length}] ${job.id}/${job.lang}: generated ${seconds.toFixed(1)}s`)
  } catch (error) {
    failed++
    console.error(`${job.id}/${job.lang}: ${error instanceof Error ? error.message : 'Generation failed'}`)
    // A shared credentials/provider failure should not cause dozens of identical paid attempts.
    if (/HTTP (400|401|402|403|404)|fetch failed/.test(error instanceof Error ? error.message : '')) break
  } finally {
    await unlink(temporaryWav).catch(() => {})
  }
}
console.log(`${completed}/${jobs.length} recordings ready; ${failed} failed. Rerun to resume missing clips.`)
if (completed !== jobs.length) process.exitCode = 1
else {
  const used = new Set(Object.values(manifest).flatMap((clips) => Object.values(clips).map((clip) => clip.src.split('/').at(-1))))
  for (const name of await readdir(audioDirectory)) {
    if (/^[a-zA-Z0-9_-]+\.mp3$/.test(name) && !used.has(name)) await unlink(join(audioDirectory, name))
  }
  await saveManifest()
}
