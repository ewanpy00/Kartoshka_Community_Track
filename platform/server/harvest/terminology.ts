import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { extractionSchema, type Extraction } from './schema.ts'

interface Term { id: string; ar: string; en: string; aliases: string[]; sources: string[] }
export interface ProductTerm extends Term {
  category: 'fruit' | 'vegetable' | 'herb' | 'field_crop' | 'fodder' | 'heritage_craft'
  variety_kind: 'cultivar' | 'market_type' | 'craft_form' | 'pattern'
  require_variety: boolean
  varieties: Term[]
}
export interface Glossary {
  version: string
  sources: Record<string, { title: string; url: string; scope: string }>
  products: ProductTerm[]
}
export interface MissingTerm {
  field: 'product' | 'variety'
  product: string | null
  original: string
}

// Normalize spelling conventions, never phonetic similarity or edit distance.
export function normalizeTerm(text: string): string {
  return text.normalize('NFKC').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim().split(/\s+/).map(word => /^[\u0600-\u06ff]+$/.test(word) ? word.replace(/^ال/, '') : word).join(' ')
}
function names(term: Term): string[] { return [term.id, term.ar, term.en, ...term.aliases].map(normalizeTerm) }
function mentioned(text: string, term: Term): boolean {
  const normalized = ` ${normalizeTerm(text)} `
  return names(term).some(name => normalized.includes(` ${name} `))
}
function exact(text: string, term: Term): boolean { return names(term).includes(normalizeTerm(text)) }

export async function loadGlossary(path: string | URL = new URL('../../config/terminology.json', import.meta.url)): Promise<Glossary> {
  const glossary = JSON.parse(await readFile(path, 'utf8')) as Glossary
  if (!glossary.version || !glossary.sources || !Array.isArray(glossary.products) || !glossary.products.length)
    throw new Error('Invalid terminology glossary')
  const check = (terms: Term[]) => {
    const ids = new Set<string>()
    const aliases = new Map<string, string>()
    for (const term of terms) {
      if (!/^[a-z][a-z0-9_]*$/.test(term.id) || ids.has(term.id) || !term.ar?.trim() || !term.en?.trim() ||
        !Array.isArray(term.aliases) || term.aliases.some(a => typeof a !== 'string' || !a.trim()) ||
        !term.sources?.length || term.sources.some(id => !glossary.sources[id])) throw new Error('Invalid glossary term or source')
      ids.add(term.id)
      for (const alias of names(term)) {
        if (aliases.has(alias) && aliases.get(alias) !== term.id) throw new Error(`Ambiguous glossary alias: ${alias}`)
        aliases.set(alias, term.id)
      }
    }
  }
  check(glossary.products)
  for (const product of glossary.products) {
    if (!['fruit', 'vegetable', 'herb', 'field_crop', 'fodder', 'heritage_craft'].includes(product.category) ||
      !['cultivar', 'market_type', 'craft_form', 'pattern'].includes(product.variety_kind) ||
      typeof product.require_variety !== 'boolean' || !Array.isArray(product.varieties)) throw new Error('Invalid glossary product configuration')
    check(product.varieties)
  }
  return glossary
}
export function glossaryHash(glossary: Glossary): string {
  return createHash('sha256').update(JSON.stringify(glossary)).digest('hex')
}
export function glossarySchema(glossary: Glossary) {
  const schema = structuredClone(extractionSchema)
  const fields = schema.properties!.items.items!.properties!
  fields.product = { type: ['string', 'null'], enum: [...glossary.products.map(p => p.id), null] }
  fields.variety = { type: ['string', 'null'], enum: [...new Set(glossary.products.flatMap(p => p.varieties.map(v => v.id))), null] }
  return schema
}

/** Enforce the product/variety pair AND its literal evidence independently of the LLM. */
export function enforceTerminology(extraction: Extraction, glossary: Glossary): MissingTerm[] {
  const missing: MissingTerm[] = []
  for (const item of extraction.items) {
    let product = glossary.products.find(p => p.id === item.product)
    const variety = product?.varieties.find(v => v.id === item.variety)
    if (product && !mentioned(item.original_product_name, product) &&
      !(variety && item.original_variety_name && exact(item.original_variety_name, variety))) product = undefined
    if (!item.source_quote.includes(item.original_product_name) ||
      (item.original_variety_name !== null && !item.source_quote.includes(item.original_variety_name))) {
      throw new Error('Original terminology evidence is absent from the source quote')
    }
    if (!product) {
      item.product = null; item.variety = null
      missing.push({ field: 'product', product: null, original: item.original_product_name })
      extraction.issues.push(`Unknown or unsupported product: ${item.original_product_name}`)
      continue
    }
    // A named cultivar must match an explicitly configured alias under this product.
    if ((item.variety !== null && (!variety || !item.original_variety_name || !exact(item.original_variety_name, variety))) ||
      (item.original_variety_name !== null && (!variety || !exact(item.original_variety_name, variety))) ||
      (product.require_variety && !variety)) {
      item.variety = null
      missing.push({ field: 'variety', product: product.id, original: item.original_variety_name ?? item.original_product_name })
      extraction.issues.push(`Clarify ${product.variety_kind} for ${item.original_product_name}: ${item.original_variety_name ?? 'not specified'}`)
    }
    if (product.id !== 'dates' && ['kimri', 'khalal', 'rutab', 'tamr'].includes(item.stage ?? '')) {
      extraction.issues.push(`Date ripeness stage is invalid for ${product.id}`)
      item.stage = null
    }
  }
  return missing
}
export function clarificationText(missing: MissingTerm[]): string {
  const terms = [...new Set(missing.map(t => t.original))].slice(0, 10).map(term => term.slice(0, 160)).join('، ')
  return `شكراً على التحديث. نحتاج إلى التأكد من اسم المنتج أو الصنف: «${terms}». يرجى استخدام خيار «رد» في واتساب على هذه الرسالة، ثم كتابة اسم المنتج واسم الصنف كما تعرفهما، أو إرسال رسالة صوتية توضح الاسم. إذا لم يكن له صنف محدد، أخبرنا بذلك. سنحفظ الاسم للمراجعة قبل نشر التحديث.`
}
