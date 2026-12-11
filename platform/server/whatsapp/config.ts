import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { resolve } from 'node:path'

export interface WhatsappConfig {
  verifyToken: string
  appSecret: string
  accessToken: string
  phoneNumberId: string
  graphVersion: string
  farmers: Record<string, string>
  port: number
  dataDirectory: string
  harvestDirectory: string
}

/** Reload editable credentials before each webhook and worker pass. */
export function loadEnvironment(platformRoot: string): Record<string, string | undefined> {
  let local: Record<string, string | undefined> = {}
  try { local = parseEnv(readFileSync(resolve(platformRoot, '.env.local'), 'utf8')) }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error }
  const env = { ...process.env, ...local }
  for (const [key, value] of Object.entries(env)) {
    if (key.startsWith('OPENROUTER_') && value !== undefined) process.env[key] = value
  }
  return env
}

export function readConfig(platformRoot: string): WhatsappConfig {
  const env = loadEnvironment(platformRoot)
  const farmers: unknown = JSON.parse(env.WHATSAPP_FARMERS || '{}')
  if (!farmers || typeof farmers !== 'object' || Array.isArray(farmers)) throw new Error('WHATSAPP_FARMERS must be a JSON object mapping phone numbers to farm IDs')
  for (const [phone, farm] of Object.entries(farmers)) {
    if (!/^\d{6,15}$/.test(phone) || typeof farm !== 'string' || !farm.trim() || farm.length > 100)
      throw new Error('WHATSAPP_FARMERS needs international phone digits without +, and nonempty farm IDs')
  }
  const graphVersion = env.WHATSAPP_GRAPH_VERSION || 'v27.0'
  if (!/^v\d+\.\d+$/.test(graphVersion)) throw new Error('Invalid WHATSAPP_GRAPH_VERSION')
  const port = Number(env.WHATSAPP_PORT || 8787)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid WHATSAPP_PORT')
  const phoneNumberId = env.WHATSAPP_PHONE_NUMBER_ID || ''
  if (phoneNumberId && !/^\d+$/.test(phoneNumberId)) throw new Error('WHATSAPP_PHONE_NUMBER_ID must contain digits')
  return {
    verifyToken: env.WHATSAPP_VERIFY_TOKEN || '', appSecret: env.WHATSAPP_APP_SECRET || '',
    accessToken: env.WHATSAPP_ACCESS_TOKEN || '', phoneNumberId, graphVersion,
    farmers: farmers as Record<string, string>, port,
    dataDirectory: resolve(platformRoot, '.whatsapp-data'),
    harvestDirectory: resolve(platformRoot, env.HARVEST_DATA_DIR || '.harvest-data'),
  }
}
