import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { loadGlossary, enforceTerminology, glossarySchema, normalizeTerm } from './terminology.ts'
import { HarvestEngine } from './engine.ts'
import { validate, type Extraction } from './schema.ts'
import type { ModelClient } from './openrouter.ts'

function facts(product: string | null, variety: string | null, name: string, originalVariety: string | null): Extraction {
  return { language: 'ar', dialect: null, issues: [], items: [{ product, variety,
    original_product_name: name, original_variety_name: originalVariety, source_quote: name,
    stage: null, availability: 'available', quantity: { description: null, value: null, unit: null },
    timing: { original: null, meaning: null }, price: { amount: null, currency: null, per: null }, fulfillment: null }] }
}
async function directory(t: TestContext) {
  const path = await mkdtemp(join(tmpdir(), 'nakhlati-terms-'))
  t.after(() => rm(path, { recursive: true, force: true }))
  return path
}

test('catalogue has bilingual sourced IDs and keeps crop cultivars distinct from craft forms', async () => {
  const glossary = await loadGlossary()
  assert.equal(glossary.products.length, 44)
  assert.equal(glossary.products.find(p => p.id === 'dates')?.varieties.length, 23)
  assert.equal(glossary.products.find(p => p.id === 'khous')?.variety_kind, 'craft_form')
  assert.equal(glossary.products.find(p => p.id === 'talli')?.variety_kind, 'pattern')
  assert.equal(glossary.products.find(p => p.id === 'lettuce')?.category, 'vegetable')
  const schema = glossarySchema(glossary)
  assert.throws(() => validate(facts('made_up', null, 'منتج جديد', null), schema), /invalid choice/)
})

test('literal Arabic and configured aliases resolve without fuzzy cultivar guesses', async () => {
  const glossary = await loadGlossary()
  const known = facts('dates', 'khalas', 'رطب خَلاص', 'خَلاص')
  assert.deepEqual(enforceTerminology(known, glossary), [])
  assert.equal(normalizeTerm('الخَـلاص'), normalizeTerm('خلاص'))
  const guessed = facts('dates', 'khalas', 'رطب خليزي', 'خليزي')
  assert.equal(enforceTerminology(guessed, glossary)[0].field, 'variety')
  assert.equal(guessed.items[0].variety, null)
  const craft = facts('talli', 'bu_khousa', 'تلي بو فتلة', 'بو فتلة')
  assert.deepEqual(enforceTerminology(craft, glossary), [])
})

test('rejects cross-product varieties, missing required varieties and evidence fabrication', async () => {
  const glossary = await loadGlossary()
  const wrongPair = facts('mango', 'khalas', 'مانجو خلاص', 'خلاص')
  assert.equal(enforceTerminology(wrongPair, glossary)[0].field, 'variety')
  const missing = facts('dates', null, 'رطب', null)
  assert.equal(enforceTerminology(missing, glossary).length, 1)
  const invented = facts('dates', 'khalas', 'رطب', 'خلاص')
  assert.throws(() => enforceTerminology(invented, glossary), /evidence/)
  const unknown = facts(null, null, 'فاكهة جديدة', null)
  assert.equal(enforceTerminology(unknown, glossary)[0].field, 'product')
})

test('unknown crop cultivars stay null, preserve originals and block publication', async t => {
  const dir = await directory(t)
  const client: ModelClient = {
    async transcribe() { return 'مانجو صنف جديد' },
    async structured<T>() { return facts('mango', null, 'مانجو صنف جديد', 'صنف جديد') as T },
  }
  const engine = new HarvestEngine(dir, client)
  const record = await engine.create({ request_id: 'unknown', farm_id: 'farm',
    recorded_at: new Date().toISOString(), timezone: 'Asia/Dubai', transcript: 'مانجو صنف جديد' })
  assert.equal(record.status, 'review')
  assert.equal(record.revisions[0].terminology?.missing[0].original, 'صنف جديد')
  assert.equal(record.revisions[0].terminology?.hash.length, 64)
  await assert.rejects(engine.approve(record.id, record.revision), /resolved issues/)
})

test('configured terms reload, farmer clarification is idempotent and original transcript survives', async t => {
  const dir = await directory(t)
  const glossary = await loadGlossary()
  const path = join(dir, 'glossary.json')
  await writeFile(path, JSON.stringify(glossary))
  let result = facts('mango', null, 'مانجو جديد', 'جديد')
  const client: ModelClient = { async transcribe() { return '' }, async structured<T>() { return structuredClone(result) as T } }
  const engine = new HarvestEngine(dir, client, path)
  const record = await engine.create({ request_id: 'clarify', farm_id: 'farm', recorded_at: new Date().toISOString(),
    timezone: 'Asia/Dubai', transcript: 'مانجو جديد' })
  assert.equal(record.revisions[0].terminology?.missing.length, 1)
  glossary.version = 'farmer-reviewed-2'
  glossary.products.find(p => p.id === 'mango')!.varieties.push({ id: 'example', ar: 'صنف تجريبي', en: 'Example cultivar', aliases: [], sources: ['liwa_2026'] })
  await writeFile(path, JSON.stringify(glossary))
  result = facts('mango', 'example', 'مانجو صنف تجريبي', 'صنف تجريبي')
  const answered = await engine.clarify(record.id, 'wamid.answer', 'مانجو صنف تجريبي')
  assert.equal(answered.revisions.at(-1)?.terminology?.missing.length, 0)
  assert.equal(answered.revisions.at(-1)?.terminology?.version, 'farmer-reviewed-2')
  assert.equal(answered.source.transcript_original, 'مانجو جديد')
  assert.equal((await engine.clarify(record.id, 'wamid.answer', 'مانجو صنف تجريبي')).revision, 2)
})

test('invalid configurable aliases fail closed', async t => {
  const dir = await directory(t)
  const glossary = await loadGlossary()
  glossary.products[1].aliases.push('رطب')
  const path = join(dir, 'bad.json')
  await writeFile(path, JSON.stringify(glossary))
  await assert.rejects(loadGlossary(path), /Ambiguous glossary alias/)
})


test('changing the glossary invalidates pending approval until re-extraction', async t => {
  const dir = await directory(t)
  const glossary = await loadGlossary()
  const path = join(dir, 'glossary.json')
  await writeFile(path, JSON.stringify(glossary))
  const client: ModelClient = { async transcribe() { return '' }, async structured<T>() { return facts('dates', 'khalas', 'رطب خلاص', 'خلاص') as T } }
  const engine = new HarvestEngine(dir, client, path)
  const record = await engine.create({ request_id: 'pending', farm_id: 'farm', recorded_at: new Date().toISOString(),
    timezone: 'Asia/Dubai', transcript: 'رطب خلاص' })
  glossary.version = 'new-version'
  await writeFile(path, JSON.stringify(glossary))
  await assert.rejects(engine.approve(record.id, 1), /Terminology changed/)
  await engine.retry(record.id)
  assert.equal((await engine.approve(record.id, 2)).status, 'approved')
})
