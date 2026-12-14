import { z } from 'zod'
import { AppError, digest, type Actor, type Env } from '../shared.js'

export const privateChannels = ['discord', 'telegram', 'zalo_personal'] as const
const view = z.object({
  ref: z.uuid(),
  channel: z.enum(privateChannels),
  company: z.string(),
  state: z.enum(['pending', 'active', 'paused', 'revoked']),
})
export type PrivateChannel = (typeof privateChannels)[number]
export type Route = {
  ref: string
  channel: PrivateChannel
  credential: string
  state: 'pending' | 'active' | 'paused'
  unlinking: number
}
const utf8 = new TextEncoder()

// The Gateway validates the human label separately from the immutable binding.
// Keep Unicode names, remove unsupported punctuation and never echo a credential.
export function reminderCompany(name: string) {
  const label = name
    .normalize('NFC')
    .replace(/dpr_[a-z0-9_-]{43}/gi, ' ')
    .replace(/dpr_/gi, 'DPR ')
    .replace(/[^\p{L}\p{N}\p{M}.,_()&'’+\-]+/gu, ' ')
    .trim()
  return Array.from(label).slice(0, 80).join('').trimEnd() || 'TOPBXB'
}

function bounded(value: string, max: number) {
  const chars = Array.from(value)
  return chars.length > max ? chars.slice(0, max - 1).join('') + '…' : value
}

// Return only bounded categories. Provider text, request metadata and fetch errors
// may contain personal information or the one-use delivery capability.
export function registrationFailure(
  actor: Actor,
  reason: 'configuration' | 'transport' | 'refused' | 'response',
  status?: number,
): never {
  const code = {
    configuration: 'REMINDER_NOT_CONFIGURED',
    transport: 'REMINDER_GATEWAY_UNREACHABLE',
    refused: 'REMINDER_GATEWAY_REFUSED',
    response: 'REMINDER_INVALID_RESPONSE',
  }[reason]
  const message =
    reason === 'configuration'
      ? actor.locale === 'vi'
        ? 'Dịch vụ nhắc việc chưa được cấu hình đầy đủ. Hãy kiểm tra cấu hình kết nối với Dewee.'
        : 'Private reminders are not configured. Check the connection settings for Dewee.'
      : actor.locale === 'vi'
        ? 'Chưa thể xác nhận kênh nhận với Dewee. Kiểm tra trạng thái nhắc việc trong tin riêng trước khi thử lại.'
        : 'Dewee could not confirm this destination. Check reminder status in your direct chat before retrying.'
  throw new AppError(code, message, 502, status === undefined ? undefined : { gateway_status: status })
}

export async function privateGateway(env: Env, actor: Actor) {
  const configured = env.DEWEE_REMINDER_ORIGIN
  const secret = env.DEWEE_REMINDER_KEY
  if (!configured || !secret || secret.trim().length < 32) throw new Error('Private reminders unavailable')
  const { origin, protocol } = new URL(configured)
  if (protocol !== 'https:' || (configured !== origin && configured !== origin + '/'))
    throw new Error('Expected a private reminder origin')
  const binding = await digest(JSON.stringify([env.PUBLIC_URL, actor.orgId, actor.userId]))
  const material = await crypto.subtle.digest('SHA-256', utf8.encode(secret))
  const key = await crypto.subtle.importKey('raw', material, 'AES-GCM', false, ['encrypt', 'decrypt'])
  // Moving ciphertext between deployments, members, channels or refs invalidates it.
  const cipher = (iv: Uint8Array<ArrayBuffer>, route: Pick<Route, 'channel' | 'ref'>) => ({
    name: 'AES-GCM',
    iv,
    additionalData: utf8.encode(JSON.stringify([origin, binding, route.channel, route.ref])),
  })
  async function open(route: Route) {
    const bytes = Uint8Array.from(atob(route.credential), (c) => c.charCodeAt(0))
    const plain = await crypto.subtle.decrypt(cipher(bytes.slice(0, 12), route), key, bytes.slice(12))
    return new TextDecoder().decode(plain)
  }
  async function post(
    path: 'register' | 'status' | 'unlink' | 'deliver',
    token: string,
    data = {},
    id?: string,
  ) {
    const signal = AbortSignal.timeout(10_000)
    const send = () =>
      fetch(origin + '/v1/private-reminders/' + path, {
        method: 'POST',
        // Handle 3xx as failure without forwarding credentials or requiring newer Workers flags.
        redirect: 'manual',
        signal,
        headers: {
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json',
          ...(id && { 'Idempotency-Key': id }),
        },
        body: JSON.stringify({ ...data, binding }),
      })
    // A scheduled retry must reload the task, membership and destination.
    // Only control operations can safely repeat their original body here.
    if (path === 'deliver') return send()
    for (let attempt = 1; ; attempt++) {
      const response = await send()
      if (response.status !== 503 || response.headers.get('Dewee-Delivery-State') !== 'not-attempted')
        return response
      if (attempt === 3) return response
      await response.body?.cancel()
      await new Promise((resolve) => setTimeout(resolve, 1000))
      if (signal.aborted) return response
    }
  }
  return {
    async register(company: string, token: string) {
      const response = await post('register', token, { company }).catch(() =>
        registrationFailure(actor, 'transport'),
      )
      if (!response.ok) registrationFailure(actor, 'refused', response.status)
      const route = view.safeParse(await response.json().catch(() => null)).data
      if (!route || route.company !== company || (route.state !== 'pending' && route.state !== 'active'))
        registrationFailure(actor, 'response')
      const iv = crypto.getRandomValues(new Uint8Array(12))
      const encrypted = await crypto.subtle.encrypt(cipher(iv, route), key, utf8.encode(token))
      const credential = btoa(String.fromCharCode(...iv, ...new Uint8Array(encrypted)))
      return { ...route, credential }
    },
    async inspect(route: Route, path: 'status' | 'unlink') {
      const response = await post(path, await open(route))
      if (!response.ok) return
      const current = view.parse(await response.json())
      if (current.ref === route.ref && current.channel === route.channel) return current.state
    },
    async deliver(route: Route, id: string, content: string) {
      const response = await post('deliver', await open(route), { content: bounded(content, 1800) }, id)
      if (
        response.status === 429 ||
        (response.status === 503 && response.headers.get('Dewee-Delivery-State') === 'not-attempted')
      )
        return { status: 'retry' as const }
      if ([400, 403, 409].includes(response.status)) return { status: 'failed' as const }
      if (!response.ok) return { status: 'unknown' as const }
      const receipt = z.object({
        status: z.literal('sent'),
        call_id: z.uuid(),
        ref: z.literal(route.ref),
      })
      return {
        status: 'accepted' as const,
        receipt: receipt.parse(await response.json()).call_id,
      }
    },
  }
}
