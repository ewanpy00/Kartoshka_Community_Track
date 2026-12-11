import { createHash } from 'node:crypto'
import type { WhatsappConfig } from './config.ts'

export interface IncomingAudio {
  id: string
  mime_type?: string
  sha256?: string
}
const MAX_AUDIO = 10_000_000
const formats: Record<string, string> = {
  'audio/ogg': 'ogg', 'audio/opus': 'ogg', 'audio/mpeg': 'mp3', 'audio/mp3': 'mp3',
  'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/wave': 'wav', 'audio/flac': 'flac',
  'audio/x-flac': 'flac', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/webm': 'webm',
}

async function limitedBody(response: Response, limit: number): Promise<Buffer> {
  if (Number(response.headers.get('content-length')) > limit) throw new Error('WhatsApp audio exceeds the 10 MB processing limit')
  if (!response.body) throw new Error('WhatsApp returned an empty media response')
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let length = 0
  try {
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) break
      length += chunk.value.length
      if (length > limit) throw new Error('WhatsApp audio exceeds the processing limit')
      chunks.push(chunk.value)
    }
  } finally { await reader.cancel().catch(() => {}) }
  if (!length) throw new Error('WhatsApp returned empty media')
  return Buffer.concat(chunks)
}
function mediaUrl(value: string): URL {
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443') ||
    !(url.hostname === 'graph.facebook.com' || url.hostname.endsWith('.fbsbx.com') || url.hostname.endsWith('.fbcdn.net')))
    throw new Error('Meta returned an unrecognized media download host')
  return url
}
function checkHash(bytes: Buffer, expected?: string): void {
  if (!expected) return
  const hash = /^[a-fA-F0-9]{64}$/.test(expected) ? Buffer.from(expected, 'hex') : Buffer.from(expected, 'base64')
  if (hash.length !== 32 || !createHash('sha256').update(bytes).digest().equals(hash)) throw new Error('WhatsApp audio checksum does not match')
}

/** Fetch a fresh short-lived media URL for every download attempt. */
export async function downloadAudio(audio: IncomingAudio, config: WhatsappConfig, transport: typeof fetch = fetch) {
  if (!/^\d+$/.test(audio.id)) throw new Error('Invalid WhatsApp media ID')
  if (!config.accessToken || !config.phoneNumberId) throw new Error('WhatsApp access token and phone number ID are required')
  const headers = { Authorization: `Bearer ${config.accessToken}` }
  const metadataResponse = await transport(
    `https://graph.facebook.com/${config.graphVersion}/${audio.id}?phone_number_id=${config.phoneNumberId}`,
    { headers, redirect: 'error', signal: AbortSignal.timeout(30_000) },
  )
  if (!metadataResponse.ok) throw new Error(`WhatsApp media lookup failed (HTTP ${metadataResponse.status}); check token expiry and permissions`)
  const metadata = JSON.parse((await limitedBody(metadataResponse, 64_000)).toString('utf8')) as {
    url?: string; file_size?: number; mime_type?: string; sha256?: string
  }
  if (typeof metadata.url !== 'string') throw new Error('WhatsApp media lookup returned no URL')
  if (metadata.file_size !== undefined && metadata.file_size > MAX_AUDIO) throw new Error('WhatsApp audio exceeds the 10 MB processing limit')
  let url = mediaUrl(metadata.url)
  let response: Response | undefined
  for (let redirects = 0; redirects < 4; redirects++) {
    response = await transport(url, { headers, redirect: 'manual', signal: AbortSignal.timeout(30_000) })
    if (response.status < 300 || response.status >= 400) break
    const location = response.headers.get('location')
    await response.body?.cancel()
    if (!location) throw new Error('WhatsApp media redirect has no destination')
    url = mediaUrl(new URL(location, url).href)
  }
  if (!response?.ok) throw new Error(`WhatsApp media download failed (HTTP ${response?.status ?? 'unknown'})`)
  const bytes = await limitedBody(response, MAX_AUDIO)
  const mime = (metadata.mime_type || response.headers.get('content-type') || audio.mime_type || '').split(';')[0].trim().toLowerCase()
  const format = formats[mime]
  if (!format) throw new Error('Unsupported WhatsApp audio format')
  checkHash(bytes, audio.sha256)
  checkHash(bytes, metadata.sha256)
  return { bytes, format }
}
