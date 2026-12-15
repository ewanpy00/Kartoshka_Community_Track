import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { HarvestEngine, validateInput, type HarvestInput } from './engine.ts'
import { extractionSchema, validate, type Extraction } from './schema.ts'
import type { ModelClient } from './openrouter.ts'

const transcript = 'عندي رطب خنيزي هالأسبوع، والكمية محدودة.'
const extraction: Extraction = {
  language: 'ar', dialect: 'ar-AE', issues: [],
  items: [{ product: 'dates', variety: 'khenaizi', original_product_name: 'رطب خنيزي', original_variety_name: 'خنيزي', stage: 'rutab',
    availability: 'available', quantity: { description: 'limited', value: null, unit: null },
    timing: { original: 'هالأسبوع', meaning: 'this_week' }, price: { amount: null, currency: null, per: null },
    fulfillment: null, source_quote: transcript }],
}
const input: HarvestInput = {
  request_id: 'record-1', farm_id: 'oasis', recorded_at: '2026-12-10T09:00:00+04:00', timezone: 'Asia/Dubai',
  audio: { data: Buffer.from('test audio').toString('base64'), format: 'wav' },
}

async function fixture(t: TestContext) {
  const directory = await mkdtemp(join(tmpdir(), 'nakhlati-harvest-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  let calls = 0
  let transcriptions = 0
  let fail = false
  let result = structuredClone(extraction)
  const client: ModelClient = {
    async transcribe() { transcriptions++; return transcript },
    async structured<T>(_instruction: string, _input: unknown, _schema: unknown, name: string): Promise<T> {
      calls++
      if (fail) throw new Error('Upstream unavailable')
      return structuredClone(name === 'harvest_translation' ? { text: 'Limited Khenaizi rutab this week.' } : result) as T
    },
  }
  return {
    engine: new HarvestEngine(directory, client),
    reopen: () => new HarvestEngine(directory, client),
    calls: () => calls, transcriptions: () => transcriptions,
    fail: (value: boolean) => { fail = value },
    result: (value: Extraction) => { result = value },
  }
}

test('concurrent duplicate submissions extract once and survive restart', async t => {
  const f = await fixture(t)
  const records = await Promise.all([f.engine.create(input), f.engine.create(input)])
  assert.equal(f.calls(), 1)
  assert.equal(f.transcriptions(), 1)
  assert.equal(records[0].status, 'review')
  const saved = await f.reopen().get(input.request_id)
  assert.equal(saved.source.audio?.data, input.audio?.data)
  assert.equal(saved.source.transcript_original, transcript)
  assert.equal(saved.revisions[0].extraction.items[0].quantity.value, null)
  await assert.rejects(f.engine.create({ ...input, farm_id: 'different' }), /different input/)
})

test('failed extraction retains transcript and retries without retranscribing', async t => {
  const f = await fixture(t)
  f.fail(true)
  const failed = await f.engine.create(input)
  assert.equal(failed.status, 'failed')
  assert.equal(failed.source.transcript_original, transcript)
  f.fail(false)
  assert.equal((await f.engine.retry(input.request_id)).status, 'review')
  assert.equal(f.transcriptions(), 1)
})

test('approval gates translation and concurrent translations share a revision cache', async t => {
  const f = await fixture(t)
  await f.engine.create(input)
  await assert.rejects(f.engine.translate(input.request_id, 'en'), /Approve/)
  await f.engine.approve(input.request_id, 1)
  await Promise.all([f.engine.translate(input.request_id, 'en'), f.engine.translate(input.request_id, 'en')])
  assert.equal(f.calls(), 2)
  await f.engine.retry(input.request_id, transcript + ' تصحيح')
  await assert.rejects(f.engine.approve(input.request_id, 1), /Revision changed/)
  await f.engine.approve(input.request_id, 2)
  const translated = await f.engine.translate(input.request_id, 'en')
  assert.equal(translated.revision, 2)
  assert.equal(f.calls(), 4)
  const saved = await f.engine.get(input.request_id)
  assert.equal(saved.source.transcript_original, transcript)
  assert.equal(saved.revisions.length, 2)
  assert.equal(saved.translations.length, 2)
})

test('multiple products persist and uncertain information blocks approval', async t => {
  const f = await fixture(t)
  const multi = structuredClone(extraction)
  multi.items.push({ ...structuredClone(multi.items[0]), variety: 'khalas', availability: 'unknown' })
  f.result(multi)
  const record = await f.engine.create(input)
  assert.equal(record.revisions[0].extraction.items.length, 2)
  await assert.rejects(f.engine.approve(input.request_id, 1), /resolved issues/)
})

test('invalid model data and unsupported evidence are never saved as harvest revisions', async t => {
  assert.throws(() => validate({ ...extraction, surprise: true }, extractionSchema), /unexpected field/)
  const invalid = structuredClone(extraction)
  invalid.items[0].quantity.value = -1
  assert.throws(() => validate(invalid, extractionSchema), /invalid number/)
  const f = await fixture(t)
  invalid.items[0].quantity.value = null
  invalid.items[0].source_quote = 'invented quotation'
  f.result(invalid)
  const record = await f.engine.create(input)
  assert.equal(record.status, 'failed')
  assert.equal(record.revisions.length, 0)
})

test('rejects unsafe IDs, invalid timezones and missing sources', () => {
  assert.throws(() => validateInput({ ...input, request_id: '../secret' }), /request_id/)
  assert.throws(() => validateInput({ ...input, timezone: 'wrong' }), /timezone/)
  assert.throws(() => validateInput({ ...input, audio: undefined }), /audio or transcript/)
  assert.throws(() => validateInput({ ...input, audio: { data: 'data:audio/wav;base64,abcd', format: 'wav' } }), /base64/)
})
