import { z } from 'zod'
import { AppError, mutate, type Actor, type Env, type Tool } from '../shared.js'
import { local } from '../work/access.js'
import { unavailable } from './common.js'
import {
  registrationFailure,
  reminderCompany,
  privateChannels,
  privateGateway,
  type PrivateChannel,
  type Route,
} from './private-gateway.js'

const offer = z.strictObject({
  token: z.string().regex(/^dpr_[A-Za-z0-9_-]{43}$/),
})
const channelName = { discord: 'Discord', telegram: 'Telegram', zalo_personal: 'Zalo' }

async function owned(env: Env, actor: Actor, channel?: PrivateChannel) {
  const { results } = await env.DB.prepare(
    `SELECT r.channel,r.ref,r.state,r.credential,r.unlinking FROM private_reminder_routes r
     JOIN memberships m ON m.org_id=r.org_id AND m.user_id=r.user_id AND m.active=1
     WHERE r.org_id=? AND r.user_id=? AND (? IS NULL OR r.channel=?)`,
  )
    .bind(actor.orgId, actor.userId, channel ?? null, channel ?? null)
    .all<Route>()
  return results
}

const matching = ' WHERE org_id=? AND user_id=? AND ref=? AND credential=?'
function identity(actor: Actor, route: Route) {
  return [actor.orgId, actor.userId, route.ref, route.credential]
}

// Only a matching, live response can make a route selectable. A failed check
// leaves the previous binding intact and never authorizes a different peer.
export async function reconcilePrivate(env: Env, actor: Actor, selectedRef?: string) {
  const routes = (await owned(env, actor)).filter(
    (r) => !r.unlinking && (!selectedRef || r.ref === selectedRef),
  )
  const checked = new Map<string, Route['state']>()
  if (!routes.length) return checked
  const gateway = await privateGateway(env, actor).catch(() => undefined)
  if (!gateway) return checked
  await Promise.all(
    routes.map(async (route) => {
      const state = await gateway.inspect(route, 'status').catch(() => undefined)
      if (!state || (state === 'pending' && route.state !== 'pending')) return
      if (state !== 'revoked') checked.set(route.ref, state)
      if (route.state === state || (route.state === 'pending' && state === 'paused')) return
      // A confirmed offer atomically occupies the current slot. A concurrent
      // reconnect or unlink invalidates this response before it can be applied.
      const action =
        state === 'revoked'
          ? 'DELETE FROM private_reminder_routes'
          : 'UPDATE OR REPLACE private_reminder_routes SET state=?'
      const write = env.DB.prepare(action + matching + ' AND state=? AND unlinking=0').bind(
        ...(state === 'revoked' ? [] : [state]),
        ...identity(actor, route),
        route.state,
      )
      try {
        await mutate(
          env,
          { ...actor, command: undefined },
          [write],
          'private_reminder',
          route.channel,
          'reminders_sync',
        )
      } catch (e) {
        if (!(e instanceof AppError && e.code === 'VERSION_CONFLICT')) throw e
      }
    }),
  )
  return checked
}

const write = { feature: 'schedules', scope: 'work:write', write: true }

export const privateReminderTools: Record<string, Tool> = {
  reminders_connect: {
    ...write,
    description:
      'Link this verified Dewee direct conversation to your current company. Show the confirmation to the member privately. Never ask for a credential or confirm on their behalf.',
    input: z.strictObject({}),
    async run(env, actor) {
      const { orgId, userId } = actor
      const name = await env.DB.prepare(
        'SELECT o.name FROM organizations o JOIN memberships m ON m.org_id=o.id WHERE o.id=? AND m.user_id=? AND m.active=1',
      )
        .bind(orgId, userId)
        .first<string>('name')
      if (!name) throw unavailable()
      const company = reminderCompany(name)
      const token = actor.oauthId && offer.safeParse(actor.privateReminder?.()).data?.token
      if (!token)
        throw new AppError(
          'CONNECT_REQUIRED',
          local(
            actor,
            'Sign in personally and ask to connect reminders in a verified Dewee direct message.',
            'Đăng nhập bằng tài khoản cá nhân rồi yêu cầu kết nối nhắc việc trong tin riêng Dewee đã xác minh.',
          ),
          409,
        )
      const gateway = await privateGateway(env, actor).catch(() =>
        registrationFailure(actor, 'configuration'),
      )
      const { ref, channel, state, credential } = await gateway.register(company, token)
      await mutate(
        env,
        actor,
        [
          // REPLACE deletes the previous row and its service subscription.
          // An offer for the same verified chat must update that row in place.
          env.DB.prepare(
            `INSERT OR REPLACE INTO private_reminder_routes(org_id,user_id,channel,ref,state,credential)
             SELECT ?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM private_reminder_routes WHERE ref=?)`,
          ).bind(orgId, userId, channel, ref, state, credential, ref),
          env.DB.prepare(
            `UPDATE OR REPLACE private_reminder_routes SET state=?,credential=?
             WHERE ref=? AND org_id=? AND user_id=? AND channel=? AND unlinking=0
             AND (state='pending' OR ?='active')`,
          ).bind(state, credential, ref, orgId, userId, channel, state),
        ],
        'private_reminder',
        channel,
        'reminders_connect',
        1,
      )
      const code = ref.slice(0, 8)
      const label = company + ' · ' + channelName[channel]
      const text =
        state === 'pending'
          ? local(
              actor,
              `${label} — Type “reminders confirm ${code}” in this direct chat or confirm in Dewee.`,
              `${label} — Gõ “nhắc việc xác nhận ${code}” trong tin riêng này hoặc xác nhận trên Dewee.`,
            )
          : local(
              actor,
              `${label} — Connected. Choose this channel to receive reminders.`,
              `${label} — Đã kết nối. Chọn kênh này để nhận nhắc việc.`,
            )
      return { channel, company, state, text }
    },
  },
  reminders_unlink: {
    ...write,
    description:
      'Disconnect your own Dewee reminder channel, including any pending offer, in this company only. No automatic email fallback.',
    input: z.strictObject({ channel: z.enum(privateChannels) }),
    async run(env, actor, { channel }) {
      const routes = await owned(env, actor, channel)
      if (!routes.length) throw unavailable()
      // Disable the exact routes locally before contacting Dewee. Keep encrypted
      // credentials until revocation succeeds so an interrupted unlink can resume.
      const mark = routes.map((r) =>
        env.DB.prepare('UPDATE private_reminder_routes SET unlinking=1' + matching).bind(
          ...identity(actor, r),
        ),
      )
      await mutate(
        env,
        { ...actor, command: undefined },
        mark,
        'private_reminder',
        channel,
        'reminders_unlink_requested',
      )
      const gateway = await privateGateway(env, actor).catch(() => undefined)
      const removed = []
      for (const route of routes) {
        if ((await gateway?.inspect(route, 'unlink').catch(() => undefined)) === 'revoked')
          removed.push(
            env.DB.prepare('DELETE FROM private_reminder_routes' + matching + ' AND unlinking=1').bind(
              ...identity(actor, route),
            ),
          )
      }
      const complete = removed.length === routes.length
      if (removed.length)
        await mutate(
          env,
          complete ? actor : { ...actor, command: undefined },
          removed,
          'private_reminder',
          channel,
          'reminders_unlink',
        )
      if (!complete)
        throw new AppError(
          'UNLINK_PENDING',
          local(
            actor,
            'Delivery stopped here. Retry disconnecting to finish in Dewee.',
            'Đã ngừng gửi tại đây. Hãy ngắt kết nối lại để hoàn tất trên Dewee.',
          ),
          503,
        )
      return { channel, state: 'revoked' }
    },
  },
}
