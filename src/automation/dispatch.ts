import { z } from 'zod'
import { sendEmail } from '../email.js'
import { type Actor, type Env } from '../shared.js'
import { sha256 } from './common.js'

const dm = z.object({
  url: z.url({ protocol: /^https$/ }),
  token: z.string().min(1),
  channel: z.string().min(1),
  chatId: z.string().min(1),
  kind: z.literal('dm'),
})

// Both the operator-provided identity binding and the admin approval must match.
// A changed channel, peer or endpoint requires fresh approval.
export async function destination(env: Env, org: string, user: string) {
  if (!env.DEWEE_DESTINATIONS) return
  try {
    const target = dm.parse(JSON.parse(env.DEWEE_DESTINATIONS)[org]?.[user])
    const url = new URL(target.url)
    if (url.pathname !== '/v1/webhooks/message' || url.username || url.password || url.search || url.hash) return
    const digest = await sha256(JSON.stringify([org, user, target.url, target.channel, target.chatId]))
    return { ...target, digest }
  } catch {
    return
  }
}

interface Result {
  status: 'accepted' | 'unknown' | 'retry' | 'failed' | 'not_connected'
  channel: 'dewee' | 'email'
  receipt?: string
}

export async function dispatch(
  env: Env,
  actor: Actor,
  approved: string | null,
  id: string,
  content: string,
): Promise<Result> {
  const target = approved && (await destination(env, actor.orgId, actor.userId))
  if (target && approved === target.digest) {
    try {
      const response = await fetch(target.url, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
        headers: {
          Authorization: 'Bearer ' + target.token,
          'Idempotency-Key': id,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ channel_name: target.channel, chat_id: target.chatId, content }),
      })
      if (response.status === 429) return { channel: 'dewee', status: 'retry' }
      if (response.ok) {
        const receipt = z
          .object({
            status: z.literal('sent'),
            call_id: z.uuid(),
            chat_id: z.literal(target.chatId),
            channel_name: z.literal(target.channel),
          })
          .parse(await response.json())
        return { channel: 'dewee', status: 'accepted', receipt: receipt.call_id }
      }
      // Fallback is safe only after a definitive refusal before dispatch.
      if (![400, 401, 403, 404, 415, 501].includes(response.status)) return { channel: 'dewee', status: 'unknown' }
    } catch {
      return { channel: 'dewee', status: 'unknown' }
    }
  }
  if (!env.EMAIL_TRANSPORT && (!env.EMAIL_FROM || !env.EMAIL)) return { channel: 'email', status: 'not_connected' }
  try {
    await sendEmail(env, actor.email, actor.locale === 'vi' ? 'Nhắc việc TOPBXB' : 'TOPBXB reminder', content)
    return { channel: 'email', status: 'accepted' }
  } catch {
    return { channel: 'email', status: 'unknown' }
  }
}
