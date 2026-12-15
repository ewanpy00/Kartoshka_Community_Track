import type { WhatsappConfig } from './config.ts'

export async function sendClarification(to: string, messageId: string, text: string,
  config: WhatsappConfig, transport: typeof fetch = fetch): Promise<string> {
  const response = await transport(`https://graph.facebook.com/${config.graphVersion}/${config.phoneNumberId}/messages`, {
    method: 'POST', headers: { Authorization: `Bearer ${config.accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to, context: { message_id: messageId },
      type: 'text', text: { body: text, preview_url: false } }),
    signal: AbortSignal.timeout(30_000),
  })
  if (!response.ok) throw new Error(`WhatsApp clarification returned HTTP ${response.status}`)
  const body = await response.json() as { messages?: { id?: string }[] }
  const id = body.messages?.[0]?.id
  if (typeof id !== 'string' || !id) throw new Error('WhatsApp clarification response omitted its message ID')
  return id
}


export interface DeliveryReceipt {
  message_id: string
  recipient: string
  phone_number_id: string
  status: 'sent' | 'delivered' | 'read' | 'failed'
  occurred_at: string
  errors: { code: number | null; title: string | null; details: string | null }[]
}
