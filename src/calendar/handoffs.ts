import { reviewer, reviewUrl, requireReview, handoff } from './consent.js'
import { z } from 'zod'
import { AppError, mutate, type Env, type Actor } from '../shared.js'
import {
  visibility,
  getVisibleEntity,
  assigneeDetails,
  local,
  missing,
  admin,
  denied,
  type Row,
} from '../work/access.js'
import { note, ref, tool, page, version, paginate, invalid } from '../work/core.js'
import { attach, formats, mediaInput, requireMedia, stored, view, type Media } from './media.js'

const provider = z.enum(['zernio', 'studix', 'multix', 'google_workspace', 'ak_render'])
const edit = { brief_ref: ref, ...version }
const body = {
  title: ref,
  body: note,
  provider,
  destination: ref,
  scheduled_at: z.iso.datetime({ offset: true }).optional(),
  format: formats.optional().describe('Omit to keep the current format. New plans default to text'),
  media: mediaInput.optional().describe('Produced photos and videos. Omit to keep them, [] removes them'),
}
// Feedback is private to the people revising or managing this visible project brief.
export function readableFeedback(a: Actor) {
  const manager = visibility(a, 'project', 'p', true)
  return {
    sql: `CASE WHEN b.status='draft' AND b.feedback IS NOT NULL
      AND (? IN (b.creator_id,b.assignee_id) OR ${manager.sql}) THEN b.feedback END`,
    params: [a.userId, ...manager.params],
  }
}
async function drafts(e: Env, a: Actor, key?: string, project?: string) {
  const v = visibility(a, 'project', 'p')
  const feedback = key ? { sql: 'NULL', params: [] } : readableFeedback(a)
  const { results } = await e.DB.prepare(
    `SELECT b.id ref,b.title,b.body,b.format,b.media,b.provider,b.destination,b.scheduled_at,b.version,b.status,
 b.project_id project_ref,p.name project_name,u.name assignee_name,b.assignee_id=? mine,b.creator_id=? created_by_me,b.receipt,
 ${feedback.sql} feedback
 FROM creative_briefs b JOIN projects p ON p.id=b.project_id AND p.org_id=b.org_id JOIN users u ON b.assignee_id=u.id
 WHERE ${v.sql} AND p.archived=0 AND (? IS NULL OR b.id=? OR b.title=? COLLATE NOCASE)
 AND (? IS NULL OR p.id=?) ORDER BY b.id=? DESC,b.updated_at DESC,b.id`,
  )
    .bind(
      a.userId,
      a.userId,
      ...feedback.params,
      ...v.params,
      key ?? null,
      key ?? null,
      key ?? null,
      project ?? null,
      project ?? null,
      key ?? null,
    )
    .all<Row & { ref: string }>()
  return results.map((b) => ({
    ...b,
    media: view(stored(b.media)),
  })) as (Row & { ref: string; media: Media[] })[]
}
async function one(e: Env, a: Actor, key: string) {
  const rows = await drafts(e, a, key)
  if (!rows.length) missing(a)
  if (rows.length > 1 && rows[0].ref !== key)
    throw new AppError('AMBIGUOUS_MATCH', local(a, 'Select a project brief.', 'Chọn đúng bản nháp.'), 409, {
      choices: rows.slice(0, 10).map((r) => ({ ref: r.ref, name: r.title, project: r.project_name })),
    })
  return rows[0]
}
const transition = {
  submit: ['draft', 'review'],
  return: ['review', 'draft'],
  approve: ['review', 'approved'],
  claim: ['approved', 'claimed'],
  record: ['claimed', 'delivered'],
} as const
export const briefTools = {
  briefs_create: tool(
    'campaigns',
    'Draft a project handoff. Name the provider, audience or destination and accountable member, plus the format and any produced media. Does not contact the provider.',
    {
      ...body,
      project_ref: ref,
      assignee_ref: ref.default('me'),
    },
    true,
    async (e, a, p) => {
      const project = await getVisibleEntity(e, a, 'project', p.project_ref)
      const user = await assigneeDetails(e, a, project.id, p.assignee_ref)
      if (user.id !== a.userId) await getVisibleEntity(e, a, 'project', project.id, true)
      const id = crypto.randomUUID(),
        v = visibility(a, 'project', 'p', user.id !== a.userId),
        v2 = visibility({ ...a, userId: user.id, role: user.role }, 'project', 'p')
      const media = await attach(e, a, project.id, p.media ?? [])
      await mutate(
        e,
        a,
        [
          e.DB.prepare(
            `INSERT INTO creative_briefs(org_id,id,project_id,title,body,destination,provider,assignee_id,creator_id,status,scheduled_at,format,media)
 SELECT ?,?,?,?,?,?,?,?,?,'draft',?,?,? FROM projects p WHERE p.id=? AND p.archived=0 AND ${v.sql} AND ${v2.sql}`,
          ).bind(
            a.orgId,
            id,
            project.id,
            p.title,
            p.body,
            p.destination,
            p.provider,
            user.id,
            a.userId,
            p.scheduled_at ?? null,
            p.format ?? 'text',
            JSON.stringify(media),
            project.id,
            ...v.params,
            ...v2.params,
          ),
        ],
        'brief',
        id,
        'briefs_create',
      )
      return {
        ref: id,
        version: 1,
        status: 'draft',
        title: p.title,
        assignee_name: user.name,
      }
    },
  ),
  briefs_list: tool(
    'campaigns',
    'Read drafts and receipts for visible projects. Private content, never forward it to a group.',
    { ...page, project_ref: ref.optional() },
    false,
    async (e, a, p) => {
      const project = p.project_ref ? await getVisibleEntity(e, a, 'project', p.project_ref) : null
      const result = paginate(await drafts(e, a, undefined, project?.id), p)
      return {
        ...result,
        items: result.items.map(({ feedback, ...b }) => ({
          ...b,
          ...(feedback ? { feedback } : {}),
          ...(b.status === 'review' ? { review_url: reviewUrl(e, b.ref, b.version) } : {}),
        })),
      }
    },
  ),
  briefs_update: tool(
    'campaigns',
    'Replace a draft before submitting it for approval, or attach the produced media. Return a brief to draft before changing the destination, the release copy or the media.',
    { ...edit, ...body },
    true,
    async (e, a, p) => {
      const b = await one(e, a, p.brief_ref)
      if (!b.mine && !b.created_by_me) denied(a)
      const v = visibility(a, 'project', 'p')
      const media = p.media && (await attach(e, a, b.project_ref, p.media, b.media))
      await mutate(
        e,
        a,
        [
          e.DB.prepare(
            `UPDATE creative_briefs SET title=?,body=?,provider=?,destination=?,scheduled_at=?,format=COALESCE(?,format),media=COALESCE(?,media),version=version+1,updated_at=?
 WHERE org_id=? AND id=? AND version=? AND status='draft' AND EXISTS(SELECT 1 FROM projects p WHERE p.id=creative_briefs.project_id AND p.archived=0 AND ${v.sql})`,
          ).bind(
            p.title,
            p.body,
            p.provider,
            p.destination,
            p.scheduled_at ?? null,
            p.format ?? null,
            media ? JSON.stringify(media) : null,
            new Date().toISOString(),
            a.orgId,
            b.ref,
            p.expected_version,
            ...v.params,
          ),
        ],
        'brief',
        b.ref,
        'briefs_update',
      )
      return {
        ref: b.ref,
        status: 'draft',
        version: b.version + 1,
        format: p.format ?? b.format,
        media_count: (media ?? b.media).length,
      }
    },
  ),
  briefs_resume: tool(
    'campaigns',
    'Recover a claimed handoff privately as the assignee. Check the provider using the delivery key before any retry. Never assume it was not delivered.',
    { brief_ref: ref },
    false,
    async (e, a, p) => {
      const b = await one(e, a, p.brief_ref)
      if (!b.mine || b.status !== 'claimed' || a.role === 'viewer' || !a.scopes.includes('work:write'))
        denied(a)
      const guard = await reviewer(e, a, b)
      if (
        !(await e.DB.prepare('SELECT 1 FROM projects p WHERE p.id=? AND p.archived=0 AND ' + guard.sql)
          .bind(b.project_ref, ...guard.params)
          .first())
      )
        denied(a)
      return {
        ref: b.ref,
        version: b.version,
        delivery: 'unknown',
        handoff: handoff(b),
        next_step: b.media.length
          ? local(
              a,
              'Check provider history before retrying. Record the existing receipt if delivered. Otherwise publish only files whose sha256 matches.',
              'Kiểm tra lịch sử trên kênh trước khi thử lại. Nếu đã gửi, ghi biên nhận. Nếu chưa, chỉ đăng tệp khớp sha256.',
            )
          : local(
              a,
              'Check provider history before retrying. Record the existing receipt if delivered.',
              'Kiểm tra lịch sử trên kênh trước khi thử lại. Nếu đã gửi, ghi biên nhận.',
            ),
      }
    },
  ),
  briefs_reassign: tool(
    'campaigns',
    'Transfer a brief to another project member. A claimed delivery always stays claimed. Other open work must be reviewed again.',
    { ...edit, assignee_ref: ref },
    true,
    async (e, a, p) => {
      const b = await one(e, a, p.brief_ref)
      if (!admin(a) && a.role !== 'lead') denied(a)
      if (b.status === 'claimed') requireReview(e, a, b)
      const assignee = await assigneeDetails(e, a, b.project_ref, p.assignee_ref)
      const v = visibility(a, 'project', 'p', true),
        v2 = visibility({ ...a, userId: assignee.id, role: assignee.role }, 'project', 'p')
      await mutate(
        e,
        a,
        [
          e.DB.prepare(
            `UPDATE creative_briefs SET assignee_id=?,feedback=NULL,version=version+1,updated_at=?,status=CASE WHEN status='claimed' THEN status ELSE 'draft' END,
    reviewer_id=CASE WHEN status='claimed' THEN reviewer_id END WHERE org_id=? AND id=? AND version=? AND status NOT IN ('delivered','cancelled')
    AND EXISTS(SELECT 1 FROM projects p WHERE p.id=creative_briefs.project_id AND p.archived=0 AND ${v.sql} AND ${v2.sql})`,
          ).bind(
            assignee.id,
            new Date().toISOString(),
            a.orgId,
            b.ref,
            p.expected_version,
            ...v.params,
            ...v2.params,
          ),
        ],
        'brief',
        b.ref,
        'briefs_reassign',
      )
      return {
        ref: b.ref,
        version: b.version + 1,
        status: b.status === 'claimed' ? 'claimed' : 'draft',
      }
    },
  ),
  briefs_advance: tool(
    'campaigns',
    'Submit, return, approve, cancel, claim once or record a delivery receipt. Send review_url privately to a project manager for hosted approval. After a lost claim response call briefs_resume. The assignee must explicitly confirm before external use. This tool never sends.',
    {
      ...edit,
      action: z.enum(['submit', 'return', 'approve', 'claim', 'record', 'cancel']),
      confirm: z.boolean().optional(),
      receipt: ref.optional(),
      feedback: z
        .string()
        .trim()
        .min(1)
        .max(1000)
        .optional()
        .describe('Private revision note for return only. Keep it separate from the release copy.'),
    },
    true,
    async (e, a, p) => {
      if (p.feedback !== undefined && p.action !== 'return')
        invalid(a, 'Add feedback only when returning a brief.', 'Chỉ thêm góp ý khi trả lại bản nháp.')
      const b = await one(e, a, p.brief_ref)
      if (p.action === 'approve') requireReview(e, a, b)
      const review = ['approve', 'return', 'cancel'].includes(p.action)
      if (review) {
        if (!admin(a) && a.role !== 'lead') denied(a)
        await getVisibleEntity(e, a, 'project', b.project_ref, true)
      } else if (!b.mine && !(p.action === 'submit' && b.created_by_me)) denied(a)
      if (['approve', 'claim'].includes(p.action) && !p.confirm)
        invalid(a, 'Confirm the content and destination first.', 'Hãy xác nhận nội dung và nơi nhận trước.')
      if ((p.action === 'record') !== !!p.receipt || p.receipt?.match(/https?:|[?&#]/i))
        invalid(
          a,
          'Use only the provider receipt reference on completion.',
          'Chỉ điền mã biên nhận khi đã hoàn thành.',
        )
      const [before, next] = p.action === 'cancel' ? [b.status, 'cancelled'] : transition[p.action]
      if (b.status !== before || (p.action === 'cancel' && !['draft', 'review', 'approved'].includes(before)))
        invalid(a, 'Refresh the brief and check its state.', 'Tải lại và kiểm tra trạng thái bản nháp.')
      if (['submit', 'approve', 'claim'].includes(p.action))
        await requireMedia(e, a, b.format as string, b.media)
      const v = visibility(a, 'project', 'p', review)
      if (p.action === 'claim') {
        const check = await reviewer(e, a, b)
        v.sql += ' AND ' + check.sql
        v.params.push(...check.params)
      }
      await mutate(
        e,
        a,
        [
          e.DB.prepare(
            `UPDATE creative_briefs SET status=?,version=version+1,media_version=version+1,receipt=?,feedback=?,updated_at=?,
 reviewer_id=CASE WHEN ?='approved' THEN ? ELSE reviewer_id END
 WHERE org_id=? AND id=? AND version=? AND status=? AND EXISTS(SELECT 1 FROM projects p WHERE p.id=creative_briefs.project_id AND p.archived=0 AND ${v.sql})`,
          ).bind(
            next,
            p.receipt ?? null,
            p.feedback ?? null,
            new Date().toISOString(),
            next,
            a.userId,
            a.orgId,
            b.ref,
            p.expected_version,
            before,
            ...v.params,
          ),
        ],
        'brief',
        b.ref,
        'briefs_' + p.action,
      )
      return {
        ref: b.ref,
        status: next,
        version: b.version + 1,
        ...(next === 'review' ? { review_url: reviewUrl(e, b.ref, b.version + 1) } : {}),
        ...(next === 'claimed'
          ? {
              handoff: handoff(b),
              next_step: b.media.length
                ? local(
                    a,
                    'Download each file, check its sha256 and stop on a mismatch. Publish those bytes once, at the planned time, with the delivery key. Then record the receipt.',
                    'Tải từng tệp, đối chiếu sha256 và dừng nếu lệch. Đăng đúng các tệp đó một lần, đúng giờ dự kiến, với khóa gửi rồi ghi biên nhận.',
                  )
                : local(
                    a,
                    'Check provider permissions and use the same delivery key once. Record its receipt.',
                    'Kiểm tra quyền trên kênh, dùng khóa gửi một lần rồi ghi lại biên nhận.',
                  ),
            }
          : {}),
      }
    },
  ),
}
