import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { createHash, createHmac } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { HarvestEngine } from '../harvest/engine.ts'
import type { ModelClient } from '../openrouter.ts'
import type { Extraction } from '../harvest/schema.ts'
import { readConfig, type WhatsappConfig } from './config.ts'
import { WhatsappInbox, type AudioEvent } from './inbox.ts'
import { sendClarification } from './replies.ts'
import { downloadAudio } from './media.ts'
import { audioEvents, deliveryEvents, incomingEvents, startWhatsappServer, validSignature } from './server.ts'

const transcript = 'عندي رطب خنيزي هالأسبوع، والكمية محدودة.'
const extraction: Extraction = {
  language: 'ar', dialect: 'ar-AE', issues: [],
  items: [{ product: 'dates', variety: 'khenaizi', original_product_name: 'رطب خنيزي', original_variety_name: 'خنيزي', stage: 'rutab', availability: 'available',
    quantity: { description: 'limited', value: null, unit: null }, timing: { original: 'هالأسبوع', meaning: 'this_week' },
    price: { amount: null, currency: null, per: null }, fulfillment: null, source_quote: transcript }],
}
const event: AudioEvent = {
  message_id: 'wamid.example', sender: '971501234567', phone_number_id: '10001',
  farm_id: 'test-farm', recorded_at: '2026-12-11T10:00:00+04:00', audio: { id: '20001', mime_type: 'audio/ogg; codecs=opus' },
}
const bytes = Buffer.from('original audio bytes')
function payload() {
  return { object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: {
    metadata: { phone_number_id: event.phone_number_id }, messages: [{
      type: 'audio', id: event.message_id, from: event.sender,
      timestamp: String(Date.parse(event.recorded_at) / 1000), audio: event.audio,
    }],
  } }] }] }
}
async function fixture(t: TestContext) {
  const root = await mkdtemp(join(tmpdir(), 'nakhlati-wa-'))
  let cleanup = async () => {}
  t.after(async () => { await cleanup(); await rm(root, { recursive: true, force: true }) })
  const oldKey = process.env.OPENROUTER_API_KEY
  process.env.OPENROUTER_API_KEY = 'test-key'
  t.after(() => { if (oldKey === undefined) delete process.env.OPENROUTER_API_KEY; else process.env.OPENROUTER_API_KEY = oldKey })
  const config: WhatsappConfig = {
    verifyToken: 'verify-example', appSecret: 'app-secret-example', accessToken: 'access-token-example',
    phoneNumberId: event.phone_number_id, graphVersion: 'v27.0', farmers: { [event.sender]: event.farm_id },
    port: 8787, dataDirectory: join(root, '.whatsapp-data'), harvestDirectory: join(root, '.harvest-data'),
  }
  let fail = false
  let result = structuredClone(extraction)
  const sent: { to: string; message: string; text: string }[] = []
  let failSend = false
  let sttCalls = 0
  let extractionCalls = 0
  let downloads = 0
  const client: ModelClient = {
    async transcribe() { sttCalls++; return transcript },
    async structured<T>(): Promise<T> {
      extractionCalls++
      if (fail) throw new Error('Model temporarily unavailable')
      return structuredClone(result) as T
    },
  }
  const engine = new HarvestEngine(config.harvestDirectory, client)
  const download = async () => { downloads++; return { bytes, format: 'ogg' } }
  const reopen = () => new WhatsappInbox(config.dataDirectory, engine, () => config, download, () => {}, async (to, message, text) => {
    sent.push({ to, message, text })
    if (failSend) throw new Error('Request timed out')
    return 'wamid.clarification'
  }, async () => { sttCalls++; return 'الصنف خنيزي' })
  return { root, config, engine, sent, result: (value: Extraction) => { result = value }, failSend: () => { failSend = true }, inbox: reopen(), reopen, onClose: (fn: () => Promise<void>) => { cleanup = fn }, fail: (value: boolean) => { fail = value },
    counts: () => ({ sttCalls, extractionCalls, downloads }) }
}

test('signature requires the exact raw body and app secret', () => {
  const body = Buffer.from(JSON.stringify(payload()))
  const signature = `sha256=${createHmac('sha256', 'secret').update(body).digest('hex')}`
  assert.equal(validSignature(body, signature, 'secret'), true)
  assert.equal(validSignature(Buffer.concat([body, Buffer.from(' ')]), signature, 'secret'), false)
  assert.equal(validSignature(body, signature, ''), false)
  assert.equal(validSignature(body, 'sha256=abc', 'secret'), false)
})

test('batched messages are restricted to the mapped farmer and business number', async t => {
  const { config } = await fixture(t)
  const input = payload()
  input.entry.push(structuredClone(input.entry[0]))
  assert.equal(audioEvents(input, config).length, 2)
  assert.equal(audioEvents(input, { ...config, farmers: {} }).length, 0)
  assert.equal(audioEvents(input, { ...config, phoneNumberId: 'different' }).length, 0)
  input.entry[0].changes[0].value.messages[0].type = 'text'
  assert.equal(audioEvents(input, config).length, 1)
})

test('concurrent duplicate deliveries create one harvest with original recording and transcript', async t => {
  const f = await fixture(t)
  const inserted = await Promise.all([f.inbox.enqueue(event), f.inbox.enqueue(event)])
  assert.equal(inserted.filter(Boolean).length, 1)
  await Promise.all([f.inbox.drain(), f.inbox.drain()])
  const job = (await f.inbox.jobs())[0]
  assert.equal(job.status, 'completed')
  const record = await f.engine.get(job.harvest_id)
  assert.equal(record.source.transcript_original, transcript)
  assert.equal(Buffer.from(record.source.audio!.data, 'base64').toString(), bytes.toString())
  assert.equal(record.revisions[0].extraction.items.length, 1)
  assert.deepEqual(await readFile(join(f.config.dataDirectory, 'audio', `${job.id}.ogg`)), bytes)
  await f.reopen().drain()
  assert.deepEqual(f.counts(), { sttCalls: 1, extractionCalls: 1, downloads: 1 })
})

test('failed extraction retries from saved transcript without downloading or transcribing again', async t => {
  const f = await fixture(t)
  f.fail(true)
  await f.inbox.enqueue(event)
  await f.inbox.drain()
  let job = (await f.inbox.jobs())[0]
  assert.equal(job.status, 'failed')
  assert.equal((await f.engine.get(job.harvest_id)).source.transcript_original, transcript)
  f.fail(false)
  await writeFile(join(f.config.dataDirectory, 'retry.request'), 'retry')
  await f.reopen().drain()
  job = (await f.inbox.jobs())[0]
  assert.equal(job.status, 'completed')
  assert.deepEqual(f.counts(), { sttCalls: 1, extractionCalls: 2, downloads: 1 })
})

test('recovery completes a saved harvest without another model call', async t => {
  const f = await fixture(t)
  await f.inbox.enqueue(event); await f.inbox.drain()
  const job = (await f.inbox.jobs())[0]
  job.status = 'processing'
  await writeFile(join(f.config.dataDirectory, 'jobs', `${job.id}.json`), JSON.stringify(job))
  await f.reopen().drain()
  assert.equal((await f.inbox.jobs())[0].status, 'completed')
  assert.deepEqual(f.counts(), { sttCalls: 1, extractionCalls: 1, downloads: 1 })
})

test('media download uses authenticated GETs, checks integrity and rejects unsafe destinations', async t => {
  const { config } = await fixture(t)
  const hash = createHash('sha256').update(bytes).digest('hex')
  let destination = 'https://lookaside.fbsbx.com/audio'
  let calls = 0
  const transport = (async (url: string | URL | Request, init?: RequestInit) => {
    calls++
    assert.ok(init)
    assert.equal(init.method, undefined)
    assert.equal((init.headers as Record<string, string>).Authorization, 'Bearer access-token-example')
    if (String(url).includes('graph.facebook.com')) return Response.json({ url: destination, mime_type: 'audio/ogg; codecs=opus', sha256: hash })
    return new Response(bytes, { headers: { 'Content-Type': 'audio/ogg' } })
  }) as typeof fetch
  const result = await downloadAudio({ ...event.audio, sha256: hash }, config, transport)
  assert.equal(result.format, 'ogg')
  assert.deepEqual(result.bytes, bytes)
  await assert.rejects(downloadAudio({ ...event.audio, sha256: '0'.repeat(64) }, config, transport), /checksum/)
  destination = 'https://example.com/leak'
  const before = calls
  await assert.rejects(downloadAudio(event.audio, config, transport), /unrecognized/)
  assert.equal(calls, before + 1)
})

test('HTTP verification, signature rejection and durable audio ingestion use dedicated routes', async t => {
  const f = await fixture(t)
  const service = await startWhatsappServer(f.root, { config: () => f.config, inbox: f.inbox, port: 0, log: () => {} })
  f.onClose(() => service.close())
  const base = `http://127.0.0.1:${service.port}`
  const challenge = await fetch(`${base}/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=verify-example&hub.challenge=12345`)
  assert.equal(await challenge.text(), '12345')
  assert.equal((await fetch(`${base}/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=12345`)).status, 403)
  assert.equal((await fetch(`${base}/api/harvests`)).status, 404)
  assert.equal((await fetch(`${base}/.env.local`)).status, 404)
  const body = JSON.stringify(payload())
  assert.equal((await fetch(`${base}/webhooks/whatsapp`, { method: 'POST', body })).status, 401)
  const signature = `sha256=${createHmac('sha256', f.config.appSecret).update(body).digest('hex')}`
  const result = await fetch(`${base}/webhooks/whatsapp`, { method: 'POST', headers: { 'X-Hub-Signature-256': signature }, body })
  assert.equal(result.status, 200)
  assert.equal((await f.inbox.jobs()).length, 1)
  await f.inbox.drain()
  assert.equal((await f.inbox.jobs())[0].status, 'completed')
})

test('credential configuration can be filled during webhook setup', async t => {
  const f = await fixture(t)
  await writeFile(join(f.root, '.env.local'), 'WHATSAPP_VERIFY_TOKEN=first\nWHATSAPP_FARMERS={}\n')
  assert.equal(readConfig(f.root).verifyToken, 'first')
  await writeFile(join(f.root, '.env.local'), 'WHATSAPP_VERIFY_TOKEN=second\nWHATSAPP_FARMERS={"971501234567":"family"}\n')
  assert.equal(readConfig(f.root).verifyToken, 'second')
  assert.equal(readConfig(f.root).farmers[event.sender], 'family')
  await writeFile(join(f.root, '.env.local'), 'WHATSAPP_FARMERS={"+971501234567":"family"}\n')
  assert.throws(() => readConfig(f.root), /without \+/)
})


test('missing cultivar asks the farmer once and a quoted text reply updates the original record', async t => {
  const f = await fixture(t)
  const unknown = structuredClone(extraction)
  unknown.items[0].variety = null
  f.result(unknown)
  const recent = { ...event, recorded_at: new Date().toISOString() }
  await f.inbox.enqueue(recent); await f.inbox.drain()
  const parent = (await f.inbox.jobs())[0]
  assert.equal(parent.clarification?.status, 'accepted')
  assert.equal(f.sent.length, 1)
  assert.equal(f.sent[0].to, event.sender)
  assert.match(f.sent[0].text, /اسم المنتج واسم الصنف/)
  await f.reopen().drain()
  assert.equal(f.sent.length, 1)
  f.result(extraction)
  await f.inbox.enqueue({ message_id: 'wamid.answer', sender: event.sender, phone_number_id: event.phone_number_id,
    farm_id: event.farm_id, recorded_at: new Date().toISOString(), text: 'الصنف خنيزي', reply_to: 'wamid.clarification' })
  await f.inbox.drain()
  const updated = await f.engine.get(parent.harvest_id)
  assert.equal(updated.revision, 2)
  assert.equal(updated.source.transcript_original, transcript)
  assert.equal(updated.farmer_clarifications?.[0].transcript, 'الصنف خنيزي')
  assert.equal(updated.revisions.at(-1)?.terminology?.missing.length, 0)
  assert.equal((await f.inbox.jobs()).find(j => j.id === parent.id)?.clarification?.status, 'answered')
})

test('uncertain sends are not automatically duplicated and old updates do not trigger replies', async t => {
  const f = await fixture(t)
  const unknown = structuredClone(extraction)
  unknown.items[0].variety = null
  f.result(unknown); f.failSend()
  await f.inbox.enqueue({ ...event, recorded_at: new Date().toISOString() }); await f.inbox.drain()
  assert.equal((await f.inbox.jobs())[0].clarification?.status, 'uncertain')
  await f.reopen().drain()
  assert.equal(f.sent.length, 1)
  await f.inbox.enqueue({ ...event, message_id: 'wamid.old', recorded_at: '2020-01-01T00:00:00Z' })
  await f.inbox.drain()
  assert.equal((await f.inbox.jobs()).find(j => j.message_id === 'wamid.old')?.clarification?.status, 'expired')
  assert.equal(f.sent.length, 1)
})

test('text clarifications require a reply context and mapped sender', async t => {
  const f = await fixture(t)
  const input = payload() as any
  input.entry[0].changes[0].value.messages = [{ type: 'text', id: 'wamid.text', from: event.sender,
    timestamp: '1797055200', text: { body: 'خنيزي' }, context: { id: 'wamid.clarification' } }]
  assert.equal(incomingEvents(input, f.config).length, 1)
  assert.equal(incomingEvents(input, { ...f.config, farmers: {} }).length, 0)
  delete input.entry[0].changes[0].value.messages[0].context
  assert.equal(incomingEvents(input, f.config).length, 0)
})

test('clarification sender uses Meta reply context and hides provider error bodies', async t => {
  const f = await fixture(t)
  const transport = (async (url: string | URL | Request, init?: RequestInit) => {
    assert.equal(String(url), 'https://graph.facebook.com/v27.0/10001/messages')
    const body = JSON.parse(String(init?.body))
    assert.equal(body.context.message_id, event.message_id)
    assert.equal(body.to, event.sender)
    assert.equal(body.text.body, 'ما اسم الصنف؟')
    return Response.json({ messages: [{ id: 'wamid.reply' }] })
  }) as typeof fetch
  assert.equal(await sendClarification(event.sender, event.message_id, 'ما اسم الصنف؟', f.config, transport), 'wamid.reply')
  const denied = (async () => new Response('private token details', { status: 401 })) as typeof fetch
  await assert.rejects(sendClarification(event.sender, event.message_id, 'اسم الصنف؟', f.config, denied), /^Error: WhatsApp clarification returned HTTP 401$/)
})


test('quoted voice clarification saves its recording and transcript without extracting a second harvest', async t => {
  const f = await fixture(t)
  const unknown = structuredClone(extraction)
  unknown.items[0].variety = null
  f.result(unknown)
  await f.inbox.enqueue({ ...event, recorded_at: new Date().toISOString() }); await f.inbox.drain()
  f.result(extraction)
  await f.inbox.enqueue({ ...event, message_id: 'wamid.voice-answer', recorded_at: new Date().toISOString(), reply_to: 'wamid.clarification' })
  await f.inbox.drain()
  const answer = (await f.inbox.jobs()).find(j => j.message_id === 'wamid.voice-answer')!
  assert.equal(answer.status, 'completed')
  const saved = JSON.parse(await readFile(join(f.config.dataDirectory, 'clarifications', `${answer.id}.json`), 'utf8'))
  assert.equal(saved.transcript, 'الصنف خنيزي')
  assert.equal(saved.audio.data, bytes.toString('base64'))
  assert.deepEqual(f.counts(), { sttCalls: 2, extractionCalls: 2, downloads: 2 })
})


test('delivery receipts retain Meta failure codes, reject unrelated numbers, and deduplicate', async t => {
  const f = await fixture(t)
  const input = { object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: {
    metadata: { phone_number_id: event.phone_number_id }, statuses: [{ id: 'wamid.clarification',
      recipient_id: event.sender, timestamp: '1797341423', status: 'failed',
      errors: [{ code: 131026, title: 'Message undeliverable', error_data: { details: 'Provider delivery failure details' } }] }],
  } }] }] }
  const receipts = deliveryEvents(input, f.config)
  assert.equal(receipts.length, 1)
  assert.equal(receipts[0].errors[0].code, 131026)
  assert.equal(deliveryEvents(input, { ...f.config, phoneNumberId: 'other' }).length, 0)
  assert.equal(deliveryEvents(input, { ...f.config, farmers: {} }).length, 0)
  assert.equal(await f.inbox.recordDelivery(receipts[0]), true)
  assert.equal(await f.inbox.recordDelivery(receipts[0]), false)
  const { readdir } = await import('node:fs/promises')
  const files = await readdir(join(f.config.dataDirectory, 'receipts'))
  assert.equal(files.length, 1)
  const saved = JSON.parse(await readFile(join(f.config.dataDirectory, 'receipts', files[0]), 'utf8'))
  assert.equal(saved.status, 'failed')
  assert.equal(saved.errors[0].details, 'Provider delivery failure details')
  input.entry[0].changes[0].value.statuses[0].status = 'read'
  assert.equal(deliveryEvents(input, f.config)[0].status, 'read')
})

test('signed status-only webhooks are durably saved without creating an incoming harvest', async t => {
  const f = await fixture(t)
  const service = await startWhatsappServer(f.root, { config: () => f.config, inbox: f.inbox, port: 0, log: () => {} })
  f.onClose(() => service.close())
  const body = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: {
    metadata: { phone_number_id: event.phone_number_id }, statuses: [{ id: 'wamid.clarification',
      recipient_id: event.sender, timestamp: '1797341423', status: 'delivered' }],
  } }] }] })
  const url = `http://127.0.0.1:${service.port}/webhooks/whatsapp`
  const signature = `sha256=${createHmac('sha256', f.config.appSecret).update(body).digest('hex')}`
  assert.equal((await fetch(url, { method: 'POST', body })).status, 401)
  const { readdir } = await import('node:fs/promises')
  await assert.rejects(readdir(join(f.config.dataDirectory, 'receipts')), /ENOENT/)
  assert.equal((await fetch(url, { method: 'POST', body, headers: { 'X-Hub-Signature-256': signature } })).status, 200)
  assert.equal((await readdir(join(f.config.dataDirectory, 'receipts'))).length, 1)
  assert.equal((await f.inbox.jobs()).length, 0)
  assert.deepEqual(f.counts(), { sttCalls: 0, extractionCalls: 0, downloads: 0 })
})
