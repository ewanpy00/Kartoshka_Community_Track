import type { IncomingMessage } from 'node:http'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'
import { EngineError, HarvestEngine, type HarvestInput } from './engine.ts'

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  if (!req.headers['content-type']?.startsWith('application/json')) throw new EngineError('Use application/json', 415)
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    const bytes = Buffer.from(chunk)
    size += bytes.length
    if (size > 14_100_000) throw new EngineError('Request is too large', 413)
    chunks.push(bytes)
  }
  try {
    const body: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error()
    return body as Record<string, unknown>
  } catch { throw new EngineError('A JSON object is required') }
}

/** Development API. Reuse HarvestEngine in the future authenticated application server. */
export function harvestPlugin(): Plugin {
  return {
    name: 'nakhlati-harvest-engine',
    configureServer(server) {
      const engine = new HarvestEngine(resolve(server.config.root, process.env.HARVEST_DATA_DIR ?? '.harvest-data'))
      server.middlewares.use('/api/harvests', (req, res) => {
        res.setHeader('Content-Type', 'application/json')
        res.setHeader('Cache-Control', 'no-store')
        void (async () => {
          const origin = req.headers.origin
          if (origin && new URL(origin).host !== req.headers.host) throw new EngineError('Cross-origin requests are disabled', 403)
          const parts = (req.url ?? '/').split('?')[0].split('/').filter(Boolean)
          if (!parts.length && req.method === 'POST') {
            const record = await engine.create(await readBody(req) as unknown as HarvestInput)
            res.statusCode = record.status === 'failed' ? 502 : 200
            return record
          }
          if (parts.length === 1 && req.method === 'GET') return engine.get(parts[0])
          if (parts.length === 2 && req.method === 'POST') {
            const body = await readBody(req)
            if (parts[1] === 'process') {
              const record = await engine.retry(parts[0], body.corrected_transcript as string | undefined)
              res.statusCode = record.status === 'failed' ? 502 : 200
              return record
            }
            if (parts[1] === 'approve') {
              if (!Number.isInteger(body.revision)) throw new EngineError('revision must be an integer')
              return engine.approve(parts[0], body.revision as number)
            }
            if (parts[1] === 'translations') return engine.translate(parts[0], body.language as string, body.dialect as string | undefined)
          }
          throw new EngineError('Endpoint not found', 404)
        })().then(result => res.end(JSON.stringify(result))).catch(error => {
          res.statusCode = error instanceof EngineError ? error.status : 500
          res.end(JSON.stringify({ error: error instanceof EngineError ? error.message : 'Harvest operation failed' }))
        })
      })
    },
  }
}
