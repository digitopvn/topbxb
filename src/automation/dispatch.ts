import { z } from 'zod'
import { sendEmail } from '../email.js'
import { type Actor, type Env } from '../shared.js'
import { privateGateway } from './private-gateway.js'
import { type Channel, resolveDestination } from './destinations.js'

interface Result {
  status: 'accepted' | 'unknown' | 'retry' | 'failed' | 'not_connected' | 'cancelled'
  channel: Channel | 'none'
  receipt?: string
}

export async function dispatch(
  env: Env,
  id: string,
  load: () => Promise<{ actor: Actor; content: string; binding?: string } | undefined>,
): Promise<Result> {
  const message = await load()
  if (!message) return { channel: 'none', status: 'cancelled' }
  const { actor, content } = message
  const resolved = await resolveDestination(env, actor, true)
  if (!resolved) return { channel: 'none', status: 'cancelled' }
  const { target } = resolved
  // A requested repeat never follows a changed destination or a fallback.
  if (message.binding && message.binding !== (target?.digest ?? 'email'))
    return { channel: 'none', status: 'cancelled' }
  if (resolved.privateSelected) {
    if (target?.kind !== 'private') return { channel: resolved.status.preferred, status: 'failed' }
    try {
      const gateway = await privateGateway(env, actor)
      return { channel: target.label, ...(await gateway.deliver(target.route, id, content)) }
    } catch {
      return { channel: target.label, status: 'unknown' }
    }
  }
  if (target?.kind === 'dm') {
    try {
      const response = await fetch(target.url, {
        method: 'POST',
        // Handle 3xx as failure without forwarding credentials or requiring newer Workers flags.
        redirect: 'manual',
        signal: AbortSignal.timeout(10_000),
        headers: {
          Authorization: 'Bearer ' + target.token,
          'Idempotency-Key': id,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ channel_name: target.channel, chat_id: target.chatId, content }),
      })
      if (response.status === 429) return { channel: target.label, status: 'retry' }
      if (response.ok) {
        const receipt = z
          .object({
            status: z.literal('sent'),
            call_id: z.uuid(),
            chat_id: z.literal(target.chatId),
            channel_name: z.literal(target.channel),
          })
          .parse(await response.json())
        return { channel: target.label, status: 'accepted', receipt: receipt.call_id }
      }
      // Fallback is safe only after a definitive refusal before dispatch.
      if (![400, 401, 403, 404, 415, 501].includes(response.status))
        return { channel: target.label, status: 'unknown' }
    } catch {
      return { channel: target.label, status: 'unknown' }
    }
  }
  if (message.binding && target) return { channel: target.label, status: 'failed' }
  // Never forward a stale webhook payload after waiting for a refusal.
  const mail = target ? await load() : message
  if (!mail || mail.actor.email !== actor.email) return { channel: 'none', status: 'cancelled' }
  const current = target ? await resolveDestination(env, mail.actor, true) : resolved
  if (!current || current.privateSelected) return { channel: 'none', status: 'cancelled' }
  if (!current.status.email_connected) return { channel: 'email', status: 'not_connected' }
  try {
    await sendEmail(
      env,
      mail.actor.email,
      mail.actor.locale === 'vi' ? 'Nhắc việc TOPBXB' : 'TOPBXB reminder',
      mail.content,
    )
    return { channel: 'email', status: 'accepted' }
  } catch {
    return { channel: 'email', status: 'unknown' }
  }
}
