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

const provider = z.enum(['zernio', 'studix', 'multix', 'google_workspace', 'ak_render'])
const edit = { brief_ref: ref, ...version }
const body = {
  title: ref,
  body: note,
  provider,
  destination: ref,
  scheduled_at: z.iso.datetime({ offset: true }).optional(),
}
async function drafts(e: Env, a: Actor, key?: string, project?: string) {
  const v = visibility(a, 'project', 'p')
  const { results } = await e.DB.prepare(
    `SELECT b.id ref,b.title,b.body,b.provider,b.destination,b.scheduled_at,b.version,b.status,
 b.project_id project_ref,p.name project_name,u.name assignee_name,b.assignee_id=? mine,b.creator_id=? created_by_me,b.receipt
 FROM creative_briefs b JOIN projects p ON p.id=b.project_id AND p.org_id=b.org_id JOIN users u ON b.assignee_id=u.id
 WHERE ${v.sql} AND p.archived=0 AND (? IS NULL OR b.id=? OR b.title=? COLLATE NOCASE)
 AND (? IS NULL OR p.id=?) ORDER BY b.id=? DESC,b.updated_at DESC,b.id`,
  )
    .bind(
      a.userId,
      a.userId,
      ...v.params,
      key ?? null,
      key ?? null,
      key ?? null,
      project ?? null,
      project ?? null,
      key ?? null,
    )
    .all<Row & { ref: string }>()
  return results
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
    'Draft a project handoff. Name the provider, audience or destination and accountable member. Does not contact the provider.',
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
      await mutate(
        e,
        a,
        [
          e.DB.prepare(
            `INSERT INTO creative_briefs(org_id,id,project_id,title,body,destination,provider,assignee_id,creator_id,status,scheduled_at)
 SELECT ?,?,?,?,?,?,?,?,?,'draft',? FROM projects p WHERE p.id=? AND p.archived=0 AND ${v.sql} AND ${v2.sql}`,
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
            project.id,
            ...v.params,
            ...v2.params,
          ),
        ],
        'brief',
        id,
        'briefs_create',
      )
      return { ref: id, version: 1, status: 'draft', title: p.title, assignee_name: user.name }
    },
  ),
  briefs_list: tool(
    'campaigns',
    'Read drafts and receipts for visible projects. Private content, never forward it to a group.',
    { ...page, project_ref: ref.optional() },
    false,
    async (e, a, p) => {
      const project = p.project_ref ? await getVisibleEntity(e, a, 'project', p.project_ref) : null
      return paginate(await drafts(e, a, undefined, project?.id), p)
    },
  ),
  briefs_update: tool(
    'campaigns',
    'Replace a draft before submitting it for approval. Return a brief to draft before changing the destination or the release copy.',
    { ...edit, ...body },
    true,
    async (e, a, p) => {
      const b = await one(e, a, p.brief_ref)
      if (!b.mine && !b.created_by_me) denied(a)
      const v = visibility(a, 'project', 'p')
      await mutate(
        e,
        a,
        [
          e.DB.prepare(
            `UPDATE creative_briefs SET title=?,body=?,provider=?,destination=?,scheduled_at=?,version=version+1,updated_at=?
 WHERE org_id=? AND id=? AND version=? AND status='draft' AND EXISTS(SELECT 1 FROM projects p WHERE p.id=creative_briefs.project_id AND p.archived=0 AND ${v.sql})`,
          ).bind(
            p.title,
            p.body,
            p.provider,
            p.destination,
            p.scheduled_at ?? null,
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
      return { ref: b.ref, status: 'draft', version: b.version + 1 }
    },
  ),
  briefs_advance: tool(
    'campaigns',
    'Submit, return, approve, cancel, claim once or record a delivery receipt. Only a project manager may approve the exact destination and copy. The assignee must explicitly confirm before external use. This tool never sends.',
    {
      ...edit,
      action: z.enum(['submit', 'return', 'approve', 'claim', 'record', 'cancel']),
      confirm: z.boolean().optional(),
      receipt: ref.optional(),
    },
    true,
    async (e, a, p) => {
      const b = await one(e, a, p.brief_ref)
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
      const v = visibility(a, 'project', 'p', review)
      await mutate(
        e,
        a,
        [
          e.DB.prepare(
            `UPDATE creative_briefs SET status=?,version=version+1,receipt=?,updated_at=?,
 reviewer_id=CASE WHEN ?='approved' THEN ? ELSE reviewer_id END
 WHERE org_id=? AND id=? AND version=? AND status=? AND EXISTS(SELECT 1 FROM projects p WHERE p.id=creative_briefs.project_id AND p.archived=0 AND ${v.sql})`,
          ).bind(
            next,
            p.receipt ?? null,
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
        ...(next === 'claimed'
          ? {
              handoff: {
                provider: b.provider,
                destination: b.destination,
                content: b.body,
                scheduled_at: b.scheduled_at,
                deduplication_key: b.ref,
              },
              next_step: local(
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
