import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, readdir, rename, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { EngineError, HarvestEngine } from '../harvest/engine.ts'
import type { WhatsappConfig } from './config.ts'
import { downloadAudio, type IncomingAudio } from './media.ts'
import { openRouterClient, type ModelClient } from '../openrouter.ts'
import { clarificationText } from '../harvest/terminology.ts'
import { sendClarification, type DeliveryReceipt } from './replies.ts'
import { saveJson } from './storage.ts'

export interface AudioEvent {
  message_id: string
  sender: string
  phone_number_id: string
  recorded_at: string
  farm_id: string
  audio: IncomingAudio
  text?: never
  reply_to?: string
}
export interface TextEvent extends Omit<AudioEvent, 'audio' | 'text'> {
  text: string
  audio?: never
}
export type IncomingEvent = AudioEvent | TextEvent
export type InboxJob = IncomingEvent & {
  id: string
  harvest_id: string
  received_at: string
  status: 'queued' | 'processing' | 'failed' | 'completed'
  attempts: number
  next_attempt_at: number | null
  audio_format: string | null
  error: string | null
  clarification_target?: string
  clarification?: {
    status: 'sending' | 'accepted' | 'sent' | 'failed' | 'uncertain' | 'expired' | 'answered'
    text: string
    message_id?: string
    response_message_id?: string
    error?: string
  }
}
type Download = typeof downloadAudio
const backoff = [5_000, 30_000]

/** Durable local inbox. One worker owns the directory while the webhook is running. */
export class WhatsappInbox {
  private directory: string
  private engine: HarvestEngine
  private config: () => WhatsappConfig
  private download: Download
  private send: typeof sendClarification
  private transcribe: ModelClient['transcribe']
  private active: Promise<void> | null = null
  private stopped = false
  private log: (message: string) => void
  constructor(directory: string, engine: HarvestEngine, config: () => WhatsappConfig,
    download: Download = downloadAudio, log: (message: string) => void = console.log, send = sendClarification, transcribe: ModelClient['transcribe'] = openRouterClient().transcribe) {
    this.directory = directory
    this.engine = engine
    this.config = config
    this.download = download
    this.log = log
    this.send = send
    this.transcribe = transcribe
  }
  private jobPath(id: string): string { return join(this.directory, 'jobs', `${id}.json`) }
  async enqueue(event: IncomingEvent): Promise<boolean> {
    const id = createHash('sha256').update(event.message_id).digest('hex')
    const job: InboxJob = {
      ...event, id, harvest_id: `wa_${id}`, received_at: new Date().toISOString(),
      status: 'queued', attempts: 0, next_attempt_at: null, audio_format: null, error: null,
    }
    return saveJson(this.jobPath(id), job, true)
  }
  async recordDelivery(receipt: DeliveryReceipt): Promise<boolean> {
    // Separate immutable receipts avoid racing with a worker that is saving the job.
    // They also retain events arriving before the send response has been saved.
    const id = createHash('sha256').update(JSON.stringify(receipt)).digest('hex')
    const added = await saveJson(join(this.directory, 'receipts', `${id}.json`), receipt, true)
    if (added) {
      const codes = receipt.errors.map(error => error.code).filter(code => code !== null).join(', ')
      this.log(`[whatsapp] Outgoing message ${receipt.status}${codes ? ` (Meta error ${codes})` : ''}. Details saved in receipts/${id}.json`)
    }
    return added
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
      if (job.clarification?.status === 'sending') {
        job.clarification.status = 'uncertain'
        job.clarification.error = 'Delivery may have succeeded before shutdown. Inspect before resending.'
        await saveJson(this.jobPath(job.id), job)
      }
      if (retryRequested && job.clarification?.status === 'failed') {
        delete job.clarification
        job.status = 'queued'
      }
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
        // A reply must explicitly reference our clarification or the original update.
        const parent = job.reply_to ? (await this.jobs()).find(candidate => candidate.sender === job.sender &&
          candidate.phone_number_id === job.phone_number_id && candidate.farm_id === job.farm_id && candidate.clarification &&
          [candidate.clarification.message_id, candidate.message_id].includes(job.reply_to) &&
          (candidate.clarification.status === 'accepted' || candidate.clarification.status === 'sent' || candidate.clarification.status === 'uncertain' || candidate.clarification.response_message_id === job.message_id)) : undefined
        if (job.text !== undefined || parent) {
          if (parent) {
            job.clarification_target = parent.harvest_id
            const answer = job.text ?? await this.clarificationTranscript(job, config)
            if (answer.length > 4000) throw new Error('Clarification exceeds 4000 characters')
            const updated = await this.engine.clarify(parent.harvest_id, job.message_id, answer)
            if (updated.status === 'failed') throw new Error(updated.error || 'Clarification processing failed')
            parent.clarification!.status = 'answered'
            parent.clarification!.response_message_id = job.message_id
            await saveJson(this.jobPath(parent.id), parent)
          }
          job.status = 'completed'; job.error = null
          await saveJson(this.jobPath(job.id), job)
          continue
        }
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
            const downloaded = await this.download(job.audio!, config)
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
        await this.askForTerminology(job, record)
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
  private async clarificationTranscript(job: InboxJob, config: WhatsappConfig): Promise<string> {
    const path = join(this.directory, 'clarifications', `${job.id}.json`)
    let answer: { audio: { data: string; format: string }; transcript: string | null }
    try { answer = JSON.parse(await readFile(path, 'utf8')) as typeof answer }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
      const audio = await this.download(job.audio!, config)
      answer = { audio: { data: audio.bytes.toString('base64'), format: audio.format }, transcript: null }
      await saveJson(path, answer)
    }
    if (!answer.transcript) {
      answer.transcript = await this.transcribe(answer.audio, 'ar')
      await saveJson(path, answer)
    }
    if (!answer.transcript.trim()) throw new Error('Clarification could not be transcribed')
    return answer.transcript
  }
  private async askForTerminology(job: InboxJob, record: Awaited<ReturnType<HarvestEngine['get']>>): Promise<void> {
    const missing = record.revisions.at(-1)?.terminology?.missing
    if (!missing?.length || job.clarification) return
    const text = clarificationText(missing)
    // Never initiate an old conversation during queue recovery.
    if (Date.now() - Date.parse(job.recorded_at) >= 24 * 60 * 60 * 1000) {
      job.clarification = { status: 'expired', text }
      await saveJson(this.jobPath(job.id), job)
      return
    }
    job.clarification = { status: 'sending', text }
    await saveJson(this.jobPath(job.id), job)
    try {
      job.clarification.message_id = await this.send(job.sender, job.message_id, text, this.config())
      job.clarification.status = 'accepted'
    } catch (error) {
      // A transport timeout can occur after Meta accepted the send. Avoid blind duplicates.
      job.clarification.status = 'uncertain'
      job.clarification.error = error instanceof Error ? error.message : 'Clarification delivery uncertain'
      if (/returned HTTP (400|401|403|404|429)$/.test(job.clarification.error)) job.clarification.status = 'failed'
    }
    await saveJson(this.jobPath(job.id), job)
    this.log(`[whatsapp] Terminology clarification ${job.clarification.status} for ${job.harvest_id}.`)
  }
  async stop(): Promise<void> { this.stopped = true; await this.active }
}
