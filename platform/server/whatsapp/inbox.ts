import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, readdir, rename, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { EngineError, HarvestEngine } from '../harvest/engine.ts'
import type { WhatsappConfig } from './config.ts'
import { downloadAudio, type IncomingAudio } from './media.ts'
import { saveJson } from './storage.ts'

export interface AudioEvent {
  message_id: string
  sender: string
  phone_number_id: string
  recorded_at: string
  farm_id: string
  audio: IncomingAudio
}
export interface InboxJob extends AudioEvent {
  id: string
  harvest_id: string
  received_at: string
  status: 'queued' | 'processing' | 'failed' | 'completed'
  attempts: number
  next_attempt_at: number | null
  audio_format: string | null
  error: string | null
}
type Download = typeof downloadAudio
const backoff = [5_000, 30_000]

/** Durable local inbox. One worker owns the directory while the webhook is running. */
export class WhatsappInbox {
  private directory: string
  private engine: HarvestEngine
  private config: () => WhatsappConfig
  private download: Download
  private active: Promise<void> | null = null
  private stopped = false
  private log: (message: string) => void
  constructor(directory: string, engine: HarvestEngine, config: () => WhatsappConfig,
    download: Download = downloadAudio, log: (message: string) => void = console.log) {
    this.directory = directory
    this.engine = engine
    this.config = config
    this.download = download
    this.log = log
  }
  private jobPath(id: string): string { return join(this.directory, 'jobs', `${id}.json`) }
  async enqueue(event: AudioEvent): Promise<boolean> {
    const id = createHash('sha256').update(event.message_id).digest('hex')
    const job: InboxJob = {
      ...event, id, harvest_id: `wa_${id}`, received_at: new Date().toISOString(),
      status: 'queued', attempts: 0, next_attempt_at: null, audio_format: null, error: null,
    }
    return saveJson(this.jobPath(id), job, true)
  }
  async jobs(): Promise<InboxJob[]> {
    await mkdir(join(this.directory, 'jobs'), { recursive: true, mode: 0o700 })
    const files = await readdir(join(this.directory, 'jobs'))
    const jobs: InboxJob[] = []
    for (const file of files.filter(name => /^[a-f0-9]{64}\.json$/.test(name))) {
      jobs.push(JSON.parse(await readFile(join(this.directory, 'jobs', file), 'utf8')) as InboxJob)
    }
    return jobs.sort((a, b) => a.received_at.localeCompare(b.received_at))
  }
  async drain(): Promise<void> {
    if (this.active) return this.active
    if (this.stopped) return
    this.active = this.run()
    try { await this.active } finally { this.active = null }
  }
  private async run(): Promise<void> {
    const retryPath = join(this.directory, 'retry.request')
    let retryRequested = false
    try { await readFile(retryPath); retryRequested = true; await unlink(retryPath) }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error }
    for (const job of await this.jobs()) {
      if (this.stopped) break
      if (retryRequested && job.status === 'failed') {
        job.status = 'queued'; job.attempts = 0; job.next_attempt_at = null
        await saveJson(this.jobPath(job.id), job)
      }
      if (job.status === 'completed' || (job.status === 'failed' && job.attempts >= 3) ||
        (job.next_attempt_at !== null && job.next_attempt_at > Date.now())) continue
      const config = this.config()
      if (!config.accessToken || !process.env.OPENROUTER_API_KEY) continue
      job.status = 'processing'
      job.attempts++
      job.next_attempt_at = null
      await saveJson(this.jobPath(job.id), job)
      try {
        // A recovered job may already have completed extraction before its last inbox save.
        let record
        try { record = await this.engine.get(job.harvest_id) }
        catch (error) { if (!(error instanceof EngineError && error.status === 404)) throw error }
        if (record) {
          if (record.status !== 'review' && record.status !== 'approved') record = await this.engine.retry(record.id)
        } else {
          let bytes: Buffer
          if (job.audio_format) {
            bytes = await readFile(join(this.directory, 'audio', `${job.id}.${job.audio_format}`))
          } else {
            const downloaded = await this.download(job.audio, config)
            bytes = downloaded.bytes
            await mkdir(join(this.directory, 'audio'), { recursive: true, mode: 0o700 })
            const destination = join(this.directory, 'audio', `${job.id}.${downloaded.format}`)
            const temporary = `${destination}.${randomUUID()}.tmp`
            await writeFile(temporary, bytes, { mode: 0o600 })
            await rename(temporary, destination)
            job.audio_format = downloaded.format
            await saveJson(this.jobPath(job.id), job)
          }
          record = await this.engine.create({
            request_id: job.harvest_id, farm_id: job.farm_id, recorded_at: job.recorded_at,
            timezone: 'Asia/Dubai', language: 'ar', dialect: 'ar-AE',
            audio: { data: bytes.toString('base64'), format: job.audio_format! },
          })
        }
        if (record.status === 'failed') throw new Error(record.error || 'Harvest processing failed')
        job.status = 'completed'
        job.error = null
        this.log(`[whatsapp] Stored transcript and insights in ${job.harvest_id}.json`)
      } catch (error) {
        job.status = 'failed'
        job.error = error instanceof Error ? error.message : 'Processing failed'
        job.next_attempt_at = job.attempts < 3 ? Date.now() + backoff[job.attempts - 1] : null
        this.log(`[whatsapp] Job ${job.id.slice(0, 12)} failed on attempt ${job.attempts}. Details are in its private inbox file.`)
      }
      await saveJson(this.jobPath(job.id), job)
    }
  }
  async stop(): Promise<void> { this.stopped = true; await this.active }
}
