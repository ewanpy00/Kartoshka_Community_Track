/** Provider schema and runtime validation share the same field definitions. */
export type Schema = {
  type: string | string[]
  properties?: Record<string, Schema>
  items?: Schema
  required?: string[]
  additionalProperties?: boolean
  enum?: unknown[]
  minimum?: number
  minLength?: number
  maxLength?: number
  maxItems?: number
}
const text: Schema = { type: 'string', minLength: 1, maxLength: 4000 }
const optionalText: Schema = { type: ['string', 'null'], minLength: 1, maxLength: 4000 }
const number: Schema = { type: ['number', 'null'], minimum: 0 }
export function object(properties: Record<string, Schema>): Schema {
  return { type: 'object', properties, required: Object.keys(properties), additionalProperties: false }
}
export const extractionSchema = object({
  language: optionalText,
  dialect: optionalText,
  items: { type: 'array', maxItems: 30, items: object({
    product: text,
    variety: optionalText,
    original_product_name: text,
    stage: optionalText,
    availability: { type: 'string', enum: ['available', 'upcoming', 'sold_out', 'unknown'] },
    quantity: object({ description: optionalText, value: number, unit: optionalText }),
    timing: object({ original: optionalText, meaning: optionalText }),
    price: object({ amount: number, currency: optionalText, per: optionalText }),
    fulfillment: optionalText,
    source_quote: text,
  }) },
  issues: { type: 'array', maxItems: 30, items: text },
})
export const translationSchema = object({ text })

export interface HarvestItem {
  product: string
  variety: string | null
  original_product_name: string
  stage: string | null
  availability: 'available' | 'upcoming' | 'sold_out' | 'unknown'
  quantity: { description: string | null; value: number | null; unit: string | null }
  timing: { original: string | null; meaning: string | null }
  price: { amount: number | null; currency: string | null; per: string | null }
  fulfillment: string | null
  source_quote: string
}
export interface Extraction {
  language: string | null
  dialect: string | null
  items: HarvestItem[]
  issues: string[]
}

export function validate(value: unknown, schema: Schema, path = '$'): void {
  const type = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value
  const types = Array.isArray(schema.type) ? schema.type : [schema.type]
  if (!types.includes(type)) throw new Error(`${path}: expected ${types.join(' or ')}`)
  if (schema.enum && !schema.enum.includes(value)) throw new Error(`${path}: invalid choice`)
  if (typeof value === 'string' && (!value.trim() || value.length > (schema.maxLength ?? Infinity)))
    throw new Error(`${path}: empty or oversized string`)
  if (typeof value === 'number' && (!Number.isFinite(value) || value < (schema.minimum ?? -Infinity)))
    throw new Error(`${path}: invalid number`)
  if (Array.isArray(value)) {
    if (value.length > (schema.maxItems ?? Infinity)) throw new Error(`${path}: too many items`)
    value.forEach((item, i) => validate(item, schema.items!, `${path}[${i}]`))
  } else if (value !== null && typeof value === 'object') {
    const fields = value as Record<string, unknown>
    for (const key of schema.required ?? []) {
      if (!(key in fields)) throw new Error(`${path}.${key}: missing field`)
    }
    for (const [key, field] of Object.entries(fields)) {
      if (!schema.properties?.[key]) throw new Error(`${path}.${key}: unexpected field`)
      validate(field, schema.properties[key], `${path}.${key}`)
    }
  }
}

/** Keep generation constraints small enough for Gemini's structured-output compiler.
 * Length and numeric limits are still enforced by validate() after generation.
 */
export function generationSchema(schema: Schema): Schema {
  const result: Schema = { type: schema.type }
  if (schema.enum) result.enum = schema.enum
  if (schema.required) result.required = schema.required
  if (schema.additionalProperties !== undefined) result.additionalProperties = schema.additionalProperties
  if (schema.items) result.items = generationSchema(schema.items)
  if (schema.properties) {
    result.properties = Object.fromEntries(
      Object.entries(schema.properties).map(([key, value]) => [key, generationSchema(value)]),
    )
  }
  return result
}
