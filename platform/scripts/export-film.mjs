#!/usr/bin/env node
/** Prepare by default. Only --render creates audio/video files. */
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import {
  access,
  mkdir,
  mkdtemp,
  open,
  readFile,
  rename,
  rm,
  stat,
} from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer, preview } from 'vite'
import { chromium } from 'playwright'

const platformRoot = fileURLToPath(new URL('../', import.meta.url))
const repoRoot = path.resolve(platformRoot, '..')
const RATE = 48000
const CHANNELS = 2

export function parseArgs(args) {
  const options = {
    render: false,
    check: false,
    overwrite: false,
    width: 1920,
    height: 1080,
    fps: 30,
    output: 'output/video/nakhlati-demo.mp4',
    help: false,
  }
  for (let i = 0; i < args.length; i++) {
    const flag = args[i]
    if (flag === '--render') options.render = true
    else if (flag === '--check') options.check = true
    else if (flag === '--overwrite') options.overwrite = true
    else if (flag === '--help') options.help = true
    else if (['--output', '--size', '--fps'].includes(flag)) {
      const value = args[++i]
      if (!value || value.startsWith('--'))
        throw new Error(`Missing value for ${flag}`)
      if (flag === '--output') options.output = value
      if (flag === '--fps') options.fps = Number(value)
      if (flag === '--size') {
        const match = /^(\d+)x(\d+)$/.exec(value)
        if (!match) throw new Error('Use --size WIDTHxHEIGHT, e.g. 1920x1080')
        options.width = Number(match[1])
        options.height = Number(match[2])
      }
    } else throw new Error(`Unknown option: ${flag}`)
  }
  if (options.render && options.check)
    throw new Error('Use --check or --render, not both')
  if (!Number.isInteger(options.fps) || options.fps < 1 || options.fps > 60)
    throw new Error('FPS must be an integer from 1 to 60')
  if (
    options.width * 9 !== options.height * 16 ||
    options.width < 640 ||
    options.width > 3840 ||
    options.width % 2 ||
    options.height % 2
  )
    throw new Error('Use even 16:9 dimensions from 640x360 to 3840x2160')
  if (!options.output.toLowerCase().endsWith('.mp4'))
    throw new Error('Output must end in .mp4')
  return options
}

export function wavHeader(frames) {
  if (
    !Number.isSafeInteger(frames) ||
    frames < 1 ||
    frames * CHANNELS * 2 + 36 > 0xffffffff
  )
    throw new Error('Invalid WAV length')
  const bytes = frames * CHANNELS * 2
  const h = Buffer.alloc(44)
  h.write('RIFF')
  h.writeUInt32LE(bytes + 36, 4)
  h.write('WAVEfmt ', 8)
  h.writeUInt32LE(16, 16)
  h.writeUInt16LE(1, 20)
  h.writeUInt16LE(CHANNELS, 22)
  h.writeUInt32LE(RATE, 24)
  h.writeUInt32LE(RATE * CHANNELS * 2, 28)
  h.writeUInt16LE(CHANNELS * 2, 32)
  h.writeUInt16LE(16, 34)
  h.write('data', 36)
  h.writeUInt32LE(bytes, 40)
  return h
}

export function validateTimeline(timeline) {
  if (!Number.isFinite(timeline.duration) || timeline.duration <= 0)
    throw new Error('Invalid film duration')
  const sorted = [...timeline.voices].sort((a, b) => a.at - b.at)
  for (let i = 0; i < sorted.length; i++) {
    const clip = sorted[i]
    if (
      !clip.src.startsWith('/audio/') ||
      clip.src.split('/').includes('..') ||
      clip.at < 0 ||
      clip.ms <= 0 ||
      clip.at + clip.ms > timeline.duration + 1
    )
      throw new Error(`Invalid voice cue: ${clip.src}`)
    if (i && clip.at < sorted[i - 1].at + sorted[i - 1].ms)
      throw new Error(`Overlapping voices: ${clip.src}`)
  }
  for (const [at] of timeline.sounds)
    if (!Number.isFinite(at) || at < 0 || at >= timeline.duration)
      throw new Error('Sound cue outside film')
}

async function loadTimeline() {
  const server = await createServer({
    root: platformRoot,
    configFile: false,
    server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    logLevel: 'silent',
  })
  try {
    const t = await server.ssrLoadModule('/src/film/timeline.ts')
    const sound = await server.ssrLoadModule('/src/film/sound.ts')
    return {
      duration: t.TOTAL,
      voices: t.VOICES,
      sounds: t.SOUNDS,
      scenes: t.SCENES,
      effectSource: sound.scheduleEffect.toString(),
    }
  } finally {
    await server.close()
  }
}

async function browserPath() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    chromium.executablePath(),
  ]
  for (const candidate of candidates.filter(Boolean))
    if (existsSync(candidate)) return candidate
  throw new Error(
    'Install Google Chrome, set CHROME_PATH, or run npx playwright install chromium',
  )
}

async function preflight(options) {
  for (const tool of ['ffmpeg', 'ffprobe']) {
    const result = spawnSync(tool, ['-version'], { encoding: 'utf8' })
    if (result.error || result.status !== 0)
      throw new Error(`${tool} is required on PATH`)
  }
  const encoders = spawnSync('ffmpeg', ['-hide_banner', '-encoders'], {
    encoding: 'utf8',
  })
  if (
    !encoders.stdout?.includes('libx264') ||
    !encoders.stdout.includes(' aac ')
  )
    throw new Error('FFmpeg needs libx264 and AAC encoders')
  const executablePath = await browserPath()
  const timeline = await loadTimeline()
  validateTimeline(timeline)
  for (const src of new Set(timeline.voices.map((v) => v.src))) {
    const asset = path.join(platformRoot, 'public', src.slice(1))
    if (!(await stat(asset)).size) throw new Error(`Empty recording: ${src}`)
  }
  const output = path.resolve(repoRoot, options.output)
  if (existsSync(output) && !options.overwrite)
    throw new Error(
      `Output exists: ${output}. Choose another path or --overwrite.`,
    )
  console.log(
    `Prepared: ${(timeline.duration / 1000).toFixed(2)} seconds; ${options.width}x${options.height}; ${options.fps} fps; ${timeline.voices.length} voice cues.`,
  )
  console.log(`Output: ${output}`)
  return { timeline, executablePath, output }
}

async function renderAudio(page, timeline, destination) {
  const file = await open(destination, 'wx')
  await file.write(wavHeader(Math.ceil((timeline.duration * RATE) / 1000)))
  try {
    await page.exposeFunction('__writeFilmPcm', async (base64) => {
      await file.write(Buffer.from(base64, 'base64'))
    })
    const sources = {}
    for (const src of new Set(timeline.voices.map((v) => v.src)))
      sources[src] = (
        await readFile(path.join(platformRoot, 'public', src.slice(1)))
      ).toString('base64')
    await page.evaluate(
      async ({ sources, timeline, rate, channels }) => {
        const ctx = new OfflineAudioContext(
          channels,
          Math.ceil((timeline.duration * rate) / 1000),
          rate,
        )
        const bus = ctx.createGain()
        bus.gain.value = 0.4
        bus.connect(ctx.destination)
        // This is our own shared synthesis function, not text from an external source.
        const scheduleEffect = (0, eval)(`(${timeline.effectSource})`)
        const decoded = new Map()
        for (const [src, base64] of Object.entries(sources))
          decoded.set(
            src,
            await ctx.decodeAudioData(
              Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)).buffer,
            ),
          )
        for (const cue of timeline.voices) {
          const source = ctx.createBufferSource()
          source.buffer = decoded.get(cue.src)
          source.connect(ctx.destination)
          source.start(
            cue.at / 1000,
            0,
            Math.min(cue.ms / 1000, source.buffer.duration),
          )
        }
        for (const [at, sound] of timeline.sounds)
          scheduleEffect(ctx, bus, sound, at / 1000 + 0.01)
        const audio = await ctx.startRendering()
        for (let offset = 0; offset < audio.length; offset += 131072) {
          const count = Math.min(131072, audio.length - offset)
          const bytes = new Uint8Array(count * channels * 2)
          const view = new DataView(bytes.buffer)
          for (let i = 0; i < count; i++)
            for (let c = 0; c < channels; c++) {
              const x = Math.max(
                -1,
                Math.min(1, audio.getChannelData(c)[offset + i]),
              )
              view.setInt16(
                (i * channels + c) * 2,
                Math.round(x * (x < 0 ? 32768 : 32767)),
                true,
              )
            }
          let binary = ''
          for (let i = 0; i < bytes.length; i += 8192)
            binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
          await window.__writeFilmPcm(btoa(binary))
        }
      },
      { sources, timeline, rate: RATE, channels: CHANNELS },
    )
  } finally {
    await file.close()
  }
}

async function render(options, prepared) {
  const { timeline, executablePath, output } = prepared
  const build = spawnSync(
    process.platform === 'win32' ? 'npm.cmd' : 'npm',
    ['run', 'build'],
    { cwd: platformRoot, stdio: 'inherit' },
  )
  if (build.status !== 0) throw new Error('Production build failed')
  await mkdir(path.dirname(output), { recursive: true })
  const work = await mkdtemp(path.join(tmpdir(), 'nakhlati-video-'))
  const partial = path.join(path.dirname(output), `.nakhlati-${Date.now()}.mp4`)
  let server, browser, encoder
  try {
    server = await preview({
      root: platformRoot,
      configFile: false,
      preview: { host: '127.0.0.1', port: 0, strictPort: true },
      logLevel: 'error',
    })
    const port = server.httpServer.address().port
    browser = await chromium.launch({
      executablePath,
      headless: true,
      args: [
        '--enable-unsafe-swiftshader',
        '--autoplay-policy=user-gesture-required',
      ],
    })
    const page = await browser.newPage({
      viewport: { width: options.width, height: options.height },
      deviceScaleFactor: 1,
      colorScheme: 'light',
      reducedMotion: 'no-preference',
    })
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    // Install before any application timers, as required by Playwright's clock API.
    await page.clock.install({ time: new Date('2026-07-14T07:00:00Z') })
    await page.goto(`http://127.0.0.1:${port}/#/film`)
    await page.evaluate(() => document.fonts.ready)
    await page.getByRole('button', { name: /Play the demo/ }).click()
    await page.getByRole('button', { name: 'Pause', exact: true }).click()
    // Warm the actual grove and its assets before the export clock starts.
    await page.locator('[data-scene="grove"]').click()
    await page.locator('.film-embedded-grove canvas').waitFor()
    await page.waitForLoadState('networkidle')
    await page.waitForFunction(
      () => !document.querySelector('.film-embedded-grove .grove-loading'),
    )
    if (errors.length) throw new Error(errors.join('\n'))
    if (await page.getByRole('button', { name: 'Mute', exact: true }).count())
      await page.getByRole('button', { name: 'Mute', exact: true }).click()
    await renderAudio(page, timeline, path.join(work, 'soundtrack.wav'))
    const freezeAt = await page.evaluate(() => Date.now() + 1000)
    await page.clock.pauseAt(freezeAt)
    await page
      .getByRole('button', { name: 'Restart', exact: true })
      .click({ force: true })
    await page.addStyleTag({
      content:
        '.film .f-controls,.film-end-actions{display:none!important}.film{cursor:none!important}',
    })
    await page.mouse.move(0, 0)
    const frames = Math.ceil((timeline.duration * options.fps) / 1000)
    encoder = spawn(
      'ffmpeg',
      [
        '-v',
        'error',
        '-n',
        '-f',
        'image2pipe',
        '-framerate',
        String(options.fps),
        '-i',
        'pipe:0',
        '-i',
        path.join(work, 'soundtrack.wav'),
        '-map',
        '0:v:0',
        '-map',
        '1:a:0',
        '-c:v',
        'libx264',
        '-preset',
        'medium',
        '-crf',
        '18',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-b:a',
        '192k',
        '-t',
        String(timeline.duration / 1000),
        '-movflags',
        '+faststart',
        partial,
      ],
      { stdio: ['pipe', 'ignore', 'pipe'] },
    )
    let diagnostic = ''
    encoder.stderr.on('data', (data) => {
      diagnostic = (diagnostic + data).slice(-12000)
    })
    const finished = new Promise((resolve, reject) => {
      encoder.on('error', reject)
      encoder.on('close', (code) =>
        code === 0
          ? resolve()
          : reject(new Error(`FFmpeg failed (${code}): ${diagnostic}`)),
      )
    })
    finished.catch(() => {})
    encoder.stdin.on('error', () => {})
    // CSS animation timelines are separate from JS timers; advance them explicitly too.
    await page.evaluate(() => {
      window.__filmAnimations = new Map()
    })
    let previous = 0
    for (let frame = 0; frame < frames; frame++) {
      const time = (frame * 1000) / options.fps
      await page.clock.runFor(time - previous)
      previous = time
      await page.evaluate((ms) => {
        for (const animation of document.getAnimations()) {
          if (!window.__filmAnimations.has(animation))
            window.__filmAnimations.set(animation, ms)
          animation.pause()
          animation.currentTime = ms - window.__filmAnimations.get(animation)
        }
      }, time)
      if (errors.length) throw new Error(errors.join('\n'))
      if (encoder.exitCode !== null)
        throw new Error(`FFmpeg stopped: ${diagnostic}`)
      const png = await page.screenshot({ type: 'png', animations: 'allow' })
      if (!encoder.stdin.write(png))
        await Promise.race([
          once(encoder.stdin, 'drain'),
          finished.then(() => {
            throw new Error('Encoder ended early')
          }),
        ])
      if (frame % options.fps === 0)
        console.log(
          `${Math.floor(time / 1000)}s / ${(timeline.duration / 1000).toFixed(1)}s`,
        )
    }
    encoder.stdin.end()
    await finished
    const probe = spawnSync(
      'ffprobe',
      ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', partial],
      { encoding: 'utf8' },
    )
    if (probe.status !== 0) throw new Error('Could not verify MP4')
    const info = JSON.parse(probe.stdout)
    if (
      !info.streams.some(
        (s) =>
          s.codec_type === 'video' &&
          s.codec_name === 'h264' &&
          s.width === options.width &&
          s.height === options.height,
      ) ||
      !info.streams.some(
        (s) => s.codec_type === 'audio' && s.codec_name === 'aac',
      ) ||
      Math.abs(Number(info.format.duration) - timeline.duration / 1000) > 0.25
    )
      throw new Error('MP4 stream or duration verification failed')
    if (!options.overwrite) {
      try {
        await access(output)
        throw new Error(
          'Output appeared while rendering; refusing to overwrite',
        )
      } catch (error) {
        if (error.code !== 'ENOENT') throw error
      }
    }
    await rename(partial, output)
    console.log(`Saved ${output}`)
  } catch (error) {
    encoder?.kill('SIGTERM')
    await rm(partial, { force: true })
    throw error
  } finally {
    await browser?.close()
    if (server) await new Promise((resolve) => server.httpServer.close(resolve))
    await rm(work, { recursive: true, force: true })
  }
}

export async function main(args = process.argv.slice(2)) {
  const options = parseArgs(args)
  if (options.help) {
    console.log(
      'Usage: npm run video:export -- [--check | --render] [--size 1920x1080] [--fps 30] [--output output/video/nakhlati-demo.mp4] [--overwrite]\nWithout --render, only prerequisites and existing assets are checked.',
    )
    return
  }
  const prepared = await preflight(options)
  if (!options.render) {
    console.log(
      'CHECK ONLY: no browser recording, audio rendering or MP4 creation. Await confirmation before using --render.',
    )
    return
  }
  await render(options, prepared)
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  main().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
