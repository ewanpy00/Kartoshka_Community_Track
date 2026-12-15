import { object, type Schema } from '../structured.ts'
export { generationSchema, object, validate } from '../structured.ts'
export type { Schema } from '../structured.ts'

const text: Schema = { type: 'string', minLength: 1, maxLength: 4000 }
const optionalText: Schema = { type: ['string', 'null'], minLength: 1, maxLength: 4000 }
const number: Schema = { type: ['number', 'null'], minimum: 0 }
export const extractionSchema = object({
  language: optionalText,
  dialect: optionalText,
  items: { type: 'array', maxItems: 30, items: object({
    product: optionalText,
    variety: optionalText,
    original_product_name: text,
    original_variety_name: optionalText,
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
  product: string | null
  variety: string | null
  original_product_name: string
  original_variety_name: string | null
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
