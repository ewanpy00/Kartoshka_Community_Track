import { spawn, spawnSync } from 'node:child_process'
import { randomBytes, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { chmod, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'

export const platformRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const repositoryRoot = resolve(platformRoot, '..')
const toolsDirectory = join(repositoryRoot, '.tools', 'ngrok')

export async function setupEnvironment(root = platformRoot) {
  const path = join(root, '.env.local')
  let text = existsSync(path) ? await readFile(path, 'utf8') : await readFile(join(root, '.env.example'), 'utf8')
  const values = parseEnv(text)
  const defaults = {
    NGROK_AUTHTOKEN: '', WHATSAPP_VERIFY_TOKEN: randomBytes(24).toString('hex'),
    WHATSAPP_APP_SECRET: '', WHATSAPP_ACCESS_TOKEN: '', WHATSAPP_PHONE_NUMBER_ID: '',
    WHATSAPP_GRAPH_VERSION: 'v27.0', WHATSAPP_FARMERS: '{}', WHATSAPP_PORT: '8787',
  }
  let changed = !existsSync(path)
  for (const [key, fallback] of Object.entries(defaults)) {
    if (!(key in values)) { text += `\n${key}=${fallback}\n`; changed = true }
    else if (key === 'WHATSAPP_VERIFY_TOKEN' && !values[key]) {
      text = text.replace(/^WHATSAPP_VERIFY_TOKEN=.*$/m, `WHATSAPP_VERIFY_TOKEN=${fallback}`)
      changed = true
    }
  }
  if (changed) await writeFile(path, text, { mode: 0o600 })
  await chmod(path, 0o600)
}

export async function ensureNgrok(env) {
  if (env.NGROK_BIN) {
    const binary = resolve(env.NGROK_BIN)
    if (!existsSync(binary)) throw new Error('NGROK_BIN does not point to an executable')
    return binary
  }
  const found = spawnSync('ngrok', ['version'], { stdio: 'ignore' })
  if (!found.error && found.status === 0) return 'ngrok'
  const binary = join(toolsDirectory, 'ngrok')
  if (existsSync(binary)) return binary
  const architecture = { arm64: 'arm64', x64: 'amd64' }[process.arch]
  if (!architecture || !['darwin', 'linux'].includes(process.platform))
    throw new Error('Automatic ngrok installation supports macOS and Linux on arm64/x64. Install ngrok separately and set NGROK_BIN for other platforms.')
  const extension = process.platform === 'darwin' ? 'zip' : 'tgz'
  const filename = `ngrok-v3-stable-${process.platform}-${architecture}.${extension}`
  const url = `https://bin.ngrok.com/c/bNyj1mQVY4c/${filename}`
  await mkdir(toolsDirectory, { recursive: true, mode: 0o700 })
  const staging = join(toolsDirectory, `install-${randomUUID()}`)
  await mkdir(staging, { mode: 0o700 })
  console.log('Downloading the official ngrok CLI into .tools/ngrok/ ...')
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(120_000) })
    if (!response.ok) throw new Error(`ngrok download failed (HTTP ${response.status})`)
    const archive = join(staging, filename)
    await writeFile(archive, Buffer.from(await response.arrayBuffer()), { mode: 0o600 })
    const extraction = process.platform === 'darwin'
      ? spawnSync('unzip', ['-oq', archive, 'ngrok', '-d', staging], { stdio: 'pipe' })
      : spawnSync('tar', ['-xzf', archive, '-C', staging, 'ngrok'], { stdio: 'pipe' })
    if (extraction.error || extraction.status !== 0) throw new Error('Unable to extract ngrok. Check that unzip (macOS) or tar (Linux) is available.')
    await chmod(join(staging, 'ngrok'), 0o700)
    await rename(join(staging, 'ngrok'), binary)
  } finally { await rm(staging, { recursive: true, force: true }) }
  return binary
}

export function callbackUrl(value) {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password) return null
    return `${url.origin}/webhooks/whatsapp`
  } catch { return null }
}
async function availablePort() {
  const server = createServer()
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve) })
  const port = server.address().port
  await new Promise(resolve => server.close(resolve))
  return port
}

export async function runDevelopment(root = platformRoot) {
  if (Number(process.versions.node.split('.')[0]) < 24) throw new Error('Node.js 24 or newer is required')
  await setupEnvironment(root)
  const { loadEnvironment, readConfig } = await import('../server/whatsapp/config.ts')
  const env = loadEnvironment(root)
  const config = readConfig(root)
  const command = process.argv[2] || 'ngrok'
  if (command === 'check') {
    for (const key of ['NGROK_AUTHTOKEN', 'WHATSAPP_VERIFY_TOKEN', 'WHATSAPP_APP_SECRET', 'WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'OPENROUTER_API_KEY', 'OPENROUTER_TRANSCRIPTION_MODEL', 'OPENROUTER_HARVEST_MODEL'])
      console.log(`${key} ${env[key] ? '[set]' : '[missing]'}`)
    console.log(`Mapped farmer numbers ${Object.keys(config.farmers).length}`)
    return
  }
  if (command === 'retry') {
    await mkdir(config.dataDirectory, { recursive: true, mode: 0o700 })
    await writeFile(join(config.dataDirectory, 'retry.request'), new Date().toISOString(), { mode: 0o600 })
    console.log('Saved a retry request. The running worker will retry failed jobs on its next pass.')
    return
  }
  if (command === 'setup') {
    const binary = await ensureNgrok(env)
    console.log(`ngrok CLI ready at ${binary}`)
    console.log('Fill the WhatsApp and ngrok fields in platform/.env.local, then run make ngrok.')
    return
  }
  if (!['ngrok', 'serve'].includes(command)) throw new Error('Use setup, check, retry, serve or ngrok')
  if (command === 'ngrok' && !env.NGROK_AUTHTOKEN)
    throw new Error('Add your ngrok dashboard authtoken to NGROK_AUTHTOKEN in platform/.env.local, then run make ngrok again.')
  const binary = command === 'ngrok' ? await ensureNgrok(env) : null
  const { startWhatsappServer } = await import('../server/whatsapp/server.ts')
  const service = await startWhatsappServer(root)
  console.log(`WhatsApp webhook listening at http://127.0.0.1:${service.port}/webhooks/whatsapp`)
  console.log(`Stored updates go to ${config.harvestDirectory}`)
  if (!config.appSecret || !config.phoneNumberId || !config.accessToken || !Object.keys(config.farmers).length)
    console.log('Meta configuration is incomplete. Fill platform/.env.local; credentials reload automatically.')

  let agent
  let closing = false
  async function stop(code = 0) {
    if (closing) return
    closing = true
    agent?.kill('SIGTERM')
    const forceExit = setTimeout(() => process.exit(code), 5000)
    forceExit.unref()
    await service.close()
    process.exitCode = code
  }
  process.once('SIGINT', () => { void stop() })
  process.once('SIGTERM', () => { void stop() })
  if (!binary) return
  try {
    const inspectorPort = await availablePort()
    const configPath = join(config.dataDirectory, 'ngrok.yml')
    await writeFile(configPath, `version: "3"\nagent:\n  web_addr: "127.0.0.1:${inspectorPort}"\n  remote_management: false\n  update_check: false\n`, { mode: 0o600 })
    agent = spawn(binary, ['http', `http://127.0.0.1:${service.port}`, '--config', configPath,
      '--log', 'stdout', '--log-format', 'json', '--inspect=false'], {
      stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, NGROK_AUTHTOKEN: env.NGROK_AUTHTOKEN },
    })
    let printed = false
    const printUrl = value => {
      const callback = callbackUrl(value)
      if (!callback || printed) return
      printed = true
      console.log(`\nMeta Callback URL\n${callback}\n`)
      console.log('Meta Verify token is WHATSAPP_VERIFY_TOKEN in platform/.env.local.')
      console.log('Subscribe to the messages webhook field. Keep this terminal running; Ctrl-C stops the service and tunnel.\n')
    }
    const secrets = Object.entries(env).filter(([key, value]) => value && /TOKEN|SECRET|KEY/.test(key)).map(([, value]) => value)
    const scrub = value => secrets.reduce((text, secret) => text.replaceAll(secret, '[redacted]'), String(value))
    for (const stream of [agent.stdout, agent.stderr]) {
      createInterface({ input: stream }).on('line', line => {
        try {
          const entry = JSON.parse(line)
          if (entry.url) printUrl(entry.url)
          if (['error', 'eror', 'crit'].includes(entry.lvl)) console.error(`[ngrok] ${scrub(entry.err || entry.msg || 'Agent error')}`)
        } catch { if (line.trim()) console.error(`[ngrok] ${scrub(line).slice(0, 1000)}`) }
      })
    }
    const startupTimer = setTimeout(() => {
      if (!printed) { console.error('ngrok did not provide a public URL within 45 seconds. Check the authtoken and network policy.'); void stop(1) }
    }, 45_000)
    startupTimer.unref()
    const discovery = setInterval(() => {
      if (printed || closing) { clearInterval(discovery); clearTimeout(startupTimer); return }
      void fetch(`http://127.0.0.1:${inspectorPort}/api/tunnels`, { signal: AbortSignal.timeout(1000) })
        .then(response => response.json()).then(result => {
          for (const tunnel of result.tunnels ?? []) if (tunnel.public_url) printUrl(tunnel.public_url)
        }).catch(() => {})
    }, 500)
    discovery.unref()
    agent.once('error', error => { console.error(`ngrok could not start: ${scrub(error.message)}`); void stop(1) })
    agent.once('exit', code => {
      clearInterval(discovery); clearTimeout(startupTimer)
      if (!closing) { console.error(`ngrok exited (${code ?? 'signal'}).`); void stop(1) }
    })
  } catch (error) { console.error(error instanceof Error ? error.message : 'ngrok startup failed'); await stop(1) }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runDevelopment().catch(error => { console.error(error instanceof Error ? error.message : 'WhatsApp development setup failed'); process.exitCode = 1 })
}
