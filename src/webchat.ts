import { createDeweeHandler, type DeweeHandler } from 'dewee-webchat/server'
import { deweeIdentitySdk } from 'dewee-webchat/server/identity'
import { authenticate } from './auth/index.js'
import { origin } from './auth/provider.js'
import { digest, type Env } from './shared.js'

// The website chat stays off until the Dewee integration and identity application are both configured.
export const webchatReady = (env: Env) =>
  !!(
    env.DEWEE_CCP_CHAT_URL &&
    env.DEWEE_WEBCHAT_INTEGRATION_ID &&
    env.DEWEE_WEBCHAT_INTEGRATION_SECRET &&
    env.DEWEE_WEBCHAT_SECRET &&
    env.DEWEE_IDENTITY_APP_ID &&
    env.DEWEE_IDENTITY_ASSERTION_SECRET
  )

// Only a signed-in, active member of the chosen company can chat. Dewee receives an opaque ID, never an email.
// The ID differs per company, so history and memory never cross from one company to another.
export async function chatUser(req: Request, env: Env) {
  const headers = new Headers(req.headers)
  // The widget sends its own session token here. It is not a TOPBXB credential.
  headers.delete('authorization')
  const actor = await authenticate(new Request(req.url, { headers }), env)
  return actor ? { subject: await digest(actor.orgId + '/' + actor.userId) } : null
}

// Ending the chat session is best effort and never blocks signing out. The browser's reuse hint
// names the session, because another isolate may have opened it.
export async function chatSignOut(req: Request, env: Env) {
  if (!webchatReady(env) || req.headers.get('origin') !== origin(env)) return null
  try {
    const form = await req.clone().formData().catch(() => null)
    const hint = form?.get('chat_hint')
    const person = await chatUser(req, env)
    if (!person) return null
    const request = new Request(req.url, { headers: req.headers })
    const handler = webchat(env)
    return () => handler.revoke(person.subject, request, typeof hint === 'string' && hint ? hint : undefined)
  } catch {
    return null
  }
}

const handlers = new WeakMap<Env, DeweeHandler>()
export function webchat(env: Env) {
  let handler = handlers.get(env)
  if (!handler) {
    handler = createDeweeHandler({
      transport: 'ccp',
      ccp: {
        chatUrl: env.DEWEE_CCP_CHAT_URL!,
        integrationId: env.DEWEE_WEBCHAT_INTEGRATION_ID!,
        integrationSecret: env.DEWEE_WEBCHAT_INTEGRATION_SECRET!,
      },
      secret: env.DEWEE_WEBCHAT_SECRET!,
      // A proxy that ends TLS makes the request URL differ from the public origin.
      allowedOrigins: [origin(env)],
      identity: {
        sdk: deweeIdentitySdk,
        authenticate: (req) => chatUser(req, env),
        appId: env.DEWEE_IDENTITY_APP_ID!,
        issuer: origin(env),
        assertionSecret: env.DEWEE_IDENTITY_ASSERTION_SECRET!,
        required: true,
        rebindEachRequest: true,
      },
    })
    handlers.set(env, handler)
  }
  return handler
}
