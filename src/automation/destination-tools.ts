import { z } from 'zod'
import { AppError, mutate, type Actor, type Tool } from '../shared.js'
import { admin, unavailable } from './common.js'
import { privateChannels } from './private-gateway.js'
import { chatChannels, configuredRoutes, destinationStatus, resolveDestination } from './destinations.js'

const read = { scope: 'work:read', feature: 'schedules' }
const write = { ...read, scope: 'work:write', write: true }

function connectionRequired(actor: Actor, forAdmin = false) {
  const en = forAdmin
    ? 'Configure the verified private channel for this member first.'
    : 'Connect and confirm in a private Dewee chat, then choose the channel again or select email.'
  const vi = forAdmin
    ? 'Hãy cấu hình kênh riêng đã xác minh của thành viên này trước.'
    : 'Kết nối và xác nhận trong tin riêng Dewee rồi chọn lại kênh, hoặc chọn email.'
  return new AppError('CONNECT_REQUIRED', actor.locale === 'vi' ? vi : en, 409)
}

export const destinationTools: Record<string, Tool> = {
  delivery_targets_list: {
    ...read,
    description:
      'Show your preferred and currently usable reminder channels. This does not confirm delivery.',
    input: z.strictObject({}),
    run: destinationStatus,
  },
  delivery_targets_choose: {
    ...write,
    description:
      'Choose email or one of your approved private reminder channels. Your schedule is unchanged.',
    input: z.strictObject({ channel: z.enum(['email', 'dewee', ...privateChannels]) }),
    async run(env, actor, { channel }) {
      const { orgId, userId } = actor
      let digest = null
      if (channel !== 'email') {
        const resolved = await resolveDestination(env, actor)
        if (!resolved) throw unavailable()
        const route = resolved.approved.get(channel)
        if (!route) throw connectionRequired(actor)
        digest = route.digest
      }
      // A concurrent revocation must also win inside the write transaction.
      await mutate(
        env,
        actor,
        [
          env.DB.prepare(
            `INSERT INTO reminder_preferences(org_id,user_id,channel,binding_digest)
             SELECT ?,?,?,? WHERE ?='email' OR EXISTS (
               SELECT 1 FROM approved_reminder_routes
               WHERE org_id=? AND user_id=? AND channel=? AND binding_digest=?)
             OR EXISTS (SELECT 1 FROM private_reminder_routes WHERE org_id=? AND user_id=?
               AND channel=? AND 'private:'||ref=? AND state='active' AND unlinking=0)
             ON CONFLICT(org_id,user_id) DO UPDATE SET
               channel=excluded.channel,binding_digest=excluded.binding_digest`,
          ).bind(
            orgId,
            userId,
            channel,
            digest,
            channel,
            orgId,
            userId,
            channel,
            digest,
            orgId,
            userId,
            channel,
            digest,
          ),
        ],
        'notification_target',
        userId,
        'delivery_targets_choose',
      )
      return destinationStatus(env, actor)
    },
  },
  delivery_targets_set: {
    ...write,
    scope: 'org:admin',
    description:
      'Approve or revoke a configured webhook. Omit channel to approve the legacy DM or revoke all webhooks. Personal links are managed by the recipient.',
    input: z.strictObject({
      member_email: z.email(),
      enabled: z.boolean(),
      channel: z.enum(chatChannels).optional(),
    }),
    async run(env, actor, a) {
      admin(actor)
      const { orgId, userId } = actor
      const db = env.DB
      const user = await db
        .prepare(
          `SELECT m.user_id FROM memberships m JOIN users u ON m.user_id=u.id
         WHERE m.org_id=? AND m.active=1 AND u.email=? COLLATE NOCASE`,
        )
        .bind(orgId, a.member_email)
        .first<string>('user_id')
      if (!user) throw unavailable()
      const channel = a.channel ?? (a.enabled ? 'dewee' : null)
      const writes: D1PreparedStatement[] = []
      let digest = null
      if (a.enabled) {
        const route = (await configuredRoutes(env, orgId, user)).get(channel)
        if (!route) throw connectionRequired(actor, true)
        digest = route.digest
        const active = 'FROM memberships WHERE org_id=? AND user_id=? AND active=1'
        writes.push(
          channel === 'dewee'
            ? db
                .prepare(
                  `INSERT INTO notification_targets(org_id,user_id,enabled,verified_by,binding_digest)
                 SELECT org_id,user_id,1,?,? ${active}
                 ON CONFLICT(org_id,user_id) DO UPDATE SET enabled=1,
                   verified_by=excluded.verified_by,binding_digest=excluded.binding_digest`,
                )
                .bind(userId, digest, orgId, user)
            : db
                .prepare(
                  `INSERT INTO reminder_approvals(org_id,user_id,channel,verified_by,binding_digest)
                 SELECT org_id,user_id,?,?,? ${active}
                 ON CONFLICT(org_id,user_id,channel) DO UPDATE SET
                   verified_by=excluded.verified_by,binding_digest=excluded.binding_digest`,
                )
                .bind(channel, userId, digest, orgId, user),
        )
      } else {
        if (!channel || channel === 'dewee') {
          writes.push(
            db
              .prepare(
                "UPDATE notification_targets SET enabled=0,verified_by=?,binding_digest='' WHERE org_id=? AND user_id=?",
              )
              .bind(userId, orgId, user),
          )
        }
        if (channel !== 'dewee') {
          writes.push(
            db
              .prepare(
                'DELETE FROM reminder_approvals WHERE org_id=? AND user_id=? AND (? IS NULL OR channel=?)',
              )
              .bind(orgId, user, channel, channel),
          )
        }
      }
      // Revoking or replacing a selected binding requires a fresh recipient
      // choice. Reapproving the same binding leaves the preference intact.
      writes.push(
        db
          .prepare(
            `UPDATE reminder_preferences SET channel='email',binding_digest=NULL
           WHERE org_id=? AND user_id=? AND channel<>'email' AND binding_digest NOT LIKE 'private:%' AND (? IS NULL OR channel=?)
           AND (? IS NULL OR binding_digest<>?)`,
          )
          .bind(orgId, user, channel, channel, digest, digest),
      )
      await mutate(
        env,
        actor,
        writes,
        'notification_target',
        user,
        'delivery_targets_set',
        a.enabled ? 0 : -1,
      )
      return { enabled: a.enabled }
    },
  },
}
