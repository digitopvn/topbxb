import { html } from 'hono/html'
import { z } from 'zod'
import { AppError, mutate, type Actor, type Env, type Tool } from '../shared.js'
import { authenticate } from './identity.js'
import { permissionName } from './views.js'
import { page, translate, type AuthContext } from './page.js'

type Grant = { connection_ref: string; client: string; scopes: string; callbacks: string; granted_at: string }

async function list(env: Env, actor: Actor) {
  const { results } = await env.DB.prepare(
    `SELECT g.id AS connection_ref,c.name AS client,g.scopes,
      c.redirectUris AS callbacks, g.updatedAt AS granted_at
    FROM oauthConsent g JOIN oauthClient c ON c.clientId=g.clientId
    JOIN auth_members a ON a.auth_id=g.userId WHERE g.referenceId=? AND a.user_id=?
    ORDER BY g.updatedAt DESC`,
  )
    .bind(actor.orgId, actor.userId)
    .all<Grant>()
  return results.map(({ callbacks, scopes, ...grant }) => ({
    ...grant,
    is_current: actor.consentId === grant.connection_ref,
    scopes: JSON.parse(scopes) as string[],
    destinations: [...new Set((JSON.parse(callbacks) as string[]).map((link) => new URL(link).origin))],
  }))
}

async function revoke(env: Env, actor: Actor, ref: string) {
  // Deleting this consent also retires its tokens and any codes still in transit.
  const statement = env.DB.prepare(
    `DELETE FROM oauthConsent WHERE id=? AND referenceId=?
      AND userId=(SELECT auth_id FROM auth_members WHERE user_id=?)`,
  ).bind(ref, actor.orgId, actor.userId)
  await mutate(env, actor, [statement], 'connection', ref, 'connections_revoke')
  return { revoked: true }
}

export const connectionTools: Record<string, Tool> = {
  connections_list: {
    description:
      'List your app connections in this company. is_current identifies this exact OAuth grant. Check it before disconnecting a duplicate.',
    input: z.object({}).strict(),
    scope: 'work:read',
    feature: 'connections',
    run: async (env, actor) => ({ connections: await list(env, actor) }),
  },
  connections_revoke: {
    description: 'Disconnect one of your own apps in this company. Select its reference from connections_list.',
    input: z.object({ connection_ref: z.string().min(1).max(128) }).strict(),
    scope: 'work:write',
    feature: 'connections',
    write: true,
    run: (env, actor, input) => revoke(env, actor, input.connection_ref),
  },
}

export async function connections(c: AuthContext) {
  if (c.req.header('authorization')) return c.body(null, 403)
  const actor = await authenticate(c.req.raw, c.env)
  if (!actor) return c.redirect('/organizations', 303)
  if (c.req.method === 'POST') {
    const { connection_ref } = await c.req.parseBody()
    if (typeof connection_ref !== 'string') throw new AppError('INVALID_INPUT', 'Choose a connection.', 400)
    await revoke(c.env, actor, connection_ref)
    return c.redirect('/connections', 303)
  }
  const t = translate(c)
  const company = await c.env.DB.prepare('SELECT name FROM organizations WHERE id=?')
    .bind(actor.orgId)
    .first<string>('name')
  const grants = await list(c.env, actor)
  return page(
    c,
    t('Kết nối của tôi', 'My connections'),
    html` <p>${actor.email} · ${company}</p>
      ${
        grants.length
          ? grants.map(
              (g) =>
                html`<hr />
                  <p><strong>${g.client}</strong><br />${g.destinations.join(', ')}</p>
                  <p class="connection-date">
                    ${t('Đã kết nối', 'Connected')} ·
                    ${new Date(g.granted_at).toLocaleString(t('vi-VN', 'en-GB'), { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'medium', timeStyle: 'medium' })}
                    (UTC+7)
                  </p>
                  <details class="connection-grant">
                    <summary>${t('Xem quyền đã cấp', 'Show permissions')}</summary>
                    <ul>
                      ${g.scopes.map((s) => html`<li>${permissionName(c, s)}</li>`)}
                    </ul>
                  </details>
                  <form method="post">
                    <button class="alt" name="connection_ref" value="${g.connection_ref}">
                      ${t('Ngắt kết nối', 'Disconnect')} ${g.client}
                    </button>
                  </form>`,
            )
          : html`<p>${t('Bạn chưa kết nối ứng dụng nào.', 'No apps connected yet.')}</p>`
      }
      <p><a href="/app">${t('Về công việc của tôi', 'Back to my work')}</a></p>`,
  )
}
