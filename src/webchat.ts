import { createDeweeHandler, type DeweeHandler } from 'dewee-webchat/server'
import { deweeIdentitySdk } from 'dewee-webchat/server/identity'
import { authenticate } from './auth/index.js'
import { origin } from './auth/provider.js'
import type { Env } from './shared.js'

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

// Only a signed-in, active member of the chosen company can chat. Dewee receives an opaque user ID, never an email.
export async function chatUser(req: Request, env: Env) {
  const headers = new Headers(req.headers)
  // The widget sends its own session token here. It is not a TOPBXB credential.
  headers.delete('authorization')
  const actor = await authenticate(new Request(req.url, { headers }), env)
  return actor ? { subject: actor.userId } : null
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
