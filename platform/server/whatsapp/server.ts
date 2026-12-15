import { createHmac, timingSafeEqual } from 'node:crypto'
import { createServer, type IncomingMessage } from 'node:http'
import { mkdir, open, readFile, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import type { DeliveryReceipt } from './replies.ts'
import { HarvestEngine } from '../harvest/engine.ts'
import { readConfig, type WhatsappConfig } from './config.ts'
import { WhatsappInbox, type AudioEvent, type IncomingEvent } from './inbox.ts'

export function validSignature(body: Buffer, signature: string | undefined, secret: string): boolean {
  if (!secret || !signature || !/^sha256=[a-f0-9]{64}$/i.test(signature)) return false
  const expected = createHmac('sha256', secret).update(body).digest()
  return timingSafeEqual(expected, Buffer.from(signature.slice(7), 'hex'))
}

interface Payload {
  object?: string
  entry?: { changes?: { field?: string; value?: {
    metadata?: { phone_number_id?: string }
    statuses?: { id?: string; status?: string; recipient_id?: string; timestamp?: string;
      errors?: { code?: number; title?: string; error_data?: { details?: string } }[] }[]
    messages?: { type?: string; id?: string; from?: string; timestamp?: string; audio?: { id?: string; mime_type?: string; sha256?: string }; text?: { body?: string }; context?: { id?: string } }[]
  } }[] }[]
}
/** Every accepted event is bound to an explicitly configured sender and business number. */
export function incomingEvents(payload: Payload, config: WhatsappConfig): IncomingEvent[] {
  if (payload.object !== 'whatsapp_business_account' || !Array.isArray(payload.entry)) return []
  const events: IncomingEvent[] = []
  for (const entry of payload.entry) {
    if (!Array.isArray(entry?.changes)) continue
    for (const change of entry.changes) {
      const value = change?.value
      if (change?.field !== 'messages' || value?.metadata?.phone_number_id !== config.phoneNumberId || !Array.isArray(value.messages)) continue
      for (const message of value.messages) {
        if (!['audio', 'text'].includes(message?.type ?? '') || typeof message.from !== 'string' || !/^\d{6,15}$/.test(message.from) ||
          !Object.hasOwn(config.farmers, message.from) || typeof message.id !== 'string' || !message.id || message.id.length > 500 ||
          typeof message.timestamp !== 'string' || !/^\d{1,12}$/.test(message.timestamp)) continue
        const timestamp = Number(message.timestamp) * 1000
        if (!Number.isFinite(new Date(timestamp).getTime())) continue
        const base = {
          message_id: message.id, sender: message.from, phone_number_id: config.phoneNumberId,
          farm_id: config.farmers[message.from], recorded_at: new Date(timestamp).toISOString(),
          reply_to: typeof message.context?.id === 'string' && message.context.id.length <= 500 ? message.context.id : undefined,
        }
        if (message.type === 'text') {
          if (base.reply_to && typeof message.text?.body === 'string' && message.text.body.trim() && message.text.body.length <= 4000)
            events.push({ ...base, text: message.text.body })
          continue
        }
        if (typeof message.audio?.id !== 'string' || !/^\d+$/.test(message.audio.id)) continue
        events.push({
          ...base,
          audio: { id: message.audio.id,
            mime_type: typeof message.audio.mime_type === 'string' ? message.audio.mime_type : undefined,
            sha256: typeof message.audio.sha256 === 'string' ? message.audio.sha256 : undefined },
        })
      }
    }
  }
  return events
}
/** Status webhooks are signed by the same endpoint and scoped to the configured number. */
export function deliveryEvents(payload: Payload, config: WhatsappConfig): DeliveryReceipt[] {
  const receipts: DeliveryReceipt[] = []
  if (payload.object !== 'whatsapp_business_account' || !Array.isArray(payload.entry)) return receipts
  for (const entry of payload.entry) {
    if (!Array.isArray(entry?.changes)) continue
    for (const change of entry.changes) {
      const value = change?.value
      if (change?.field !== 'messages' || value?.metadata?.phone_number_id !== config.phoneNumberId || !Array.isArray(value.statuses)) continue
      for (const status of value.statuses) {
        if (!status || !['sent', 'delivered', 'read', 'failed'].includes(status.status ?? '') ||
          typeof status.id !== 'string' || !status.id || status.id.length > 500 ||
          typeof status.recipient_id !== 'string' || !Object.hasOwn(config.farmers, status.recipient_id) ||
          typeof status.timestamp !== 'string' || !/^\d{1,12}$/.test(status.timestamp)) continue
        const date = new Date(Number(status.timestamp) * 1000)
        if (!Number.isFinite(date.getTime())) continue
        receipts.push({ message_id: status.id, recipient: status.recipient_id, phone_number_id: config.phoneNumberId,
          status: status.status as DeliveryReceipt['status'], occurred_at: date.toISOString(),
          errors: Array.isArray(status.errors) ? status.errors.slice(0, 10).map(error => ({
            code: Number.isSafeInteger(error?.code) ? error.code! : null,
            title: typeof error?.title === 'string' ? error.title.slice(0, 500) : null,
            details: typeof error?.error_data?.details === 'string' ? error.error_data.details.slice(0, 2000) : null,
          })) : [] })
      }
    }
  }
  return receipts
}
export function audioEvents(payload: Payload, config: WhatsappConfig): AudioEvent[] {
  return incomingEvents(payload, config).filter((event): event is AudioEvent => event.audio !== undefined)
}
async function rawBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 1_000_000) throw new Error('Webhook body exceeds 1 MB')
    chunks.push(Buffer.from(chunk))
  }
  return Buffer.concat(chunks)
}

/** Return a release function. A stale lock from a stopped process is recoverable. */
async function workerLock(directory: string): Promise<() => Promise<void>> {
  await mkdir(directory, { recursive: true, mode: 0o700 })
  const path = join(directory, 'worker.lock')
  try {
    const file = await open(path, 'wx', 0o600)
    await file.writeFile(String(process.pid)); await file.close()
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
    const owner = Number(await readFile(path, 'utf8'))
    if (!Number.isInteger(owner) || owner < 1) throw new Error('Invalid WhatsApp worker lock; inspect .whatsapp-data/worker.lock')
    try { process.kill(owner, 0) }
    catch (check) {
      if ((check as NodeJS.ErrnoException).code !== 'ESRCH') throw check
      await unlink(path)
      return workerLock(directory)
    }
    throw new Error('A WhatsApp worker already owns this data directory')
  }
  return () => unlink(path)
}

export async function startWhatsappServer(platformRoot: string, options: { config?: () => WhatsappConfig; inbox?: WhatsappInbox; port?: number; log?: (message: string) => void } = {}) {
  const config = options.config ?? (() => readConfig(platformRoot))
  const initial = config()
  const log = options.log ?? console.log
  if (!initial.verifyToken) throw new Error('WHATSAPP_VERIFY_TOKEN is required; run make whatsapp-setup')
  const inbox = options.inbox ?? new WhatsappInbox(initial.dataDirectory, new HarvestEngine(initial.harvestDirectory), config, undefined, log)
  const release = await workerLock(initial.dataDirectory)
  const server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    void (async () => {
      const url = new URL(req.url ?? '/', 'http://localhost')
      if (url.pathname === '/health' && req.method === 'GET') {
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify({ service: 'nakhlati-whatsapp-inbound', status: 'ok' })); return
      }
      if (url.pathname !== '/webhooks/whatsapp') { res.writeHead(404).end(); return }
      const settings = config()
      if (req.method === 'GET') {
        if (url.searchParams.get('hub.mode') !== 'subscribe' || !settings.verifyToken ||
          url.searchParams.get('hub.verify_token') !== settings.verifyToken || !url.searchParams.has('hub.challenge')) {
          res.writeHead(403).end('Verification failed'); return
        }
        res.setHeader('Content-Type', 'text/plain')
        res.end(url.searchParams.get('hub.challenge')); return
      }
      if (req.method !== 'POST') { res.writeHead(405).end(); return }
      if (!settings.appSecret || !settings.phoneNumberId) { res.writeHead(503).end('Configure WhatsApp app secret and phone number ID'); return }
      const raw = await rawBody(req)
      const signature = req.headers['x-hub-signature-256']
      if (!validSignature(raw, typeof signature === 'string' ? signature : undefined, settings.appSecret)) {
        res.writeHead(401).end('Invalid webhook signature'); return
      }
      let payload: Payload
      try {
        payload = JSON.parse(raw.toString('utf8')) as Payload
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error()
      } catch { res.writeHead(400).end('Invalid JSON'); return }
      const events = incomingEvents(payload, settings)
      const receipts = deliveryEvents(payload, settings)
      for (const receipt of receipts) await inbox.recordDelivery(receipt)
      let added = 0
      for (const event of events) if (await inbox.enqueue(event)) added++
      // Acknowledge only after all accepted events have durable inbox entries.
      res.writeHead(200).end('EVENT_RECEIVED')
      if (added) log(`[whatsapp] Queued ${added} farmer update(s).`)
      else if (!receipts.length) log('[whatsapp] Delivery acknowledged with no new mapped updates.')
      void inbox.drain().catch(() => log('[whatsapp] Worker could not read its local inbox. It will retry.'))
    })().catch(() => {
      if (!res.headersSent) res.writeHead(503)
      res.end('Webhook could not be stored; retry delivery')
    })
  })
  try {
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject)
      server.listen(options.port ?? initial.port, '127.0.0.1', () => { server.removeListener('error', reject); resolve() })
    })
  } catch (error) { await release(); throw error }
  const timer = setInterval(() => { void inbox.drain().catch(() => log('[whatsapp] Inbox processing failed; retrying.')) }, 1000)
  void inbox.drain().catch(() => log('[whatsapp] Inbox recovery pending.'))
  const address = server.address()
  return {
    server, inbox, port: typeof address === 'object' && address ? address.port : initial.port,
    async close() {
      clearInterval(timer)
      await new Promise<void>(resolve => { server.close(() => resolve()); server.closeIdleConnections() })
      await inbox.stop()
      await release()
    },
  }
}
