import { AppError, type Actor } from '../shared.js'
import { getVisibleEntity, local, projectParticipant, visibility } from '../work/access.js'
import { page, ref, tool } from '../work/core.js'
import { reviewUrl } from './consent.js'
import { readableFeedback } from './handoffs.js'

type Brief = {
  ref: string
  title: string
  version: number
  status: 'draft' | 'review' | 'approved' | 'claimed'
  format: string
  media_count: number
  project_name: string
  assignee_name: string
  scheduled_at: string | null
  overdue: number
  feedback: string | null
  returned: number
  manages: number
  owns: number | null
  created: number | null
  assigned: number
  authorized: number
  total: number
  position: number
  past_due: number
  unconfirmed: number
}

function guidance(a: Actor, b: Brief) {
  const step = (action: string, en: string, vi: string) => ({
    action,
    next_step: local(a, en, vi),
  })
  if (b.status === 'claimed' && !b.authorized)
    return step(
      'blocked',
      'Approval access changed. Resolve it privately before checking the handoff. Do not resend.',
      'Quyền duyệt đã thay đổi. Khôi phục quyền trước khi đối chiếu riêng. Đừng gửi lại.',
    )
  if (!b.assigned)
    return b.manages
      ? step('blocked', 'Reassign to someone with project access.', 'Giao lại cho người có quyền xem dự án.')
      : step('blocked', 'A manager needs to reassign this work.', 'Quản lý cần giao lại việc này.')
  if (!b.authorized)
    return b.manages
      ? step(
          'blocked',
          'Approval is no longer valid. Reassign the plan for fresh review.',
          'Quyền duyệt đã thay đổi. Giao lại kế hoạch để duyệt lại.',
        )
      : step(
          'blocked',
          'Approval is no longer valid. Ask a project manager to reassign for fresh review.',
          'Quyền duyệt đã thay đổi. Nhờ quản lý giao lại để duyệt lại.',
        )
  if (b.status === 'claimed')
    return b.owns
      ? step(
          'check_handoff',
          'Check the handoff privately against provider history. Record the receipt if delivered. Do not resend.',
          'Đối chiếu riêng với lịch sử trên kênh. Nếu đã gửi, ghi biên nhận. Đừng gửi lại.',
        )
      : step(
          'view',
          'Delivery is unconfirmed. Wait for the assignee to verify the receipt.',
          'Chưa rõ kết quả gửi. Chờ người phụ trách đối chiếu biên nhận.',
        )
  if (b.status === 'approved')
    return b.owns
      ? step(
          'claim',
          'Check the approved content and destination before confirming the claim.',
          'Xem lại nội dung đã duyệt và nơi nhận trước khi nhận việc.',
        )
      : step('view', 'Wait for the assignee to claim the plan.', 'Chờ người phụ trách nhận việc.')
  if (b.status === 'review')
    return b.manages
      ? step(
          'review',
          'Open the private review to approve this version or return it for edits.',
          'Mở trang duyệt riêng để duyệt phiên bản này hoặc trả lại để sửa.',
        )
      : step('await_review', 'Wait for private approval.', 'Chờ quản lý duyệt trên trang riêng.')
  if (!b.owns && !b.created)
    return step(
      'view',
      'Await submission by the author or assignee.',
      'Chờ người soạn hoặc người phụ trách gửi duyệt.',
    )
  return b.returned
    ? step(
        'revise',
        'Revise the returned draft and resubmit it for review.',
        'Sửa bản nháp bị trả lại rồi gửi duyệt lại.',
      )
    : step(
        'submit',
        'Check the copy and destination, then submit for review.',
        'Kiểm tra nội dung và nơi nhận rồi gửi duyệt.',
      )
}

export const briefsQueue = tool(
  'campaigns',
  'Privately check open project briefs for missing receipts, blocked approvals and upcoming deadlines. Use hosted review for approval. Only the assignee can check an uncertain delivery with briefs_resume. Never resend from this queue.',
  { ...page, project_ref: ref.optional() },
  false,
  async (e, a, p) => {
    const project = p.project_ref ? await getVisibleEntity(e, a, 'project', p.project_ref) : null
    const read = visibility(a, 'project', 'p')
    const write = a.role !== 'viewer' && a.scopes.includes('work:write')
    const manage = write ? visibility(a, 'project', 'p', true) : { sql: '0', params: [] }
    const feedback = readableFeedback(a)
    // Draft edits keep a return open, even if the reviewer left no note.
    const { results } = await e.DB.prepare(
      `WITH changes AS (
        SELECT ref,MAX(seq)=MAX(CASE WHEN action='briefs_return' THEN seq END) returned
        FROM audit_events WHERE org_id=? AND entity='brief' AND action<>'briefs_update' GROUP BY ref
      ), visible AS (
        SELECT b.id ref,b.title,b.status,b.format,json_array_length(b.media) media_count,b.version,b.scheduled_at,p.name project_name,u.name assignee_name,
          b.status='draft' AND COALESCE(c.returned,0) returned,${feedback.sql} feedback,
          b.scheduled_at IS NOT NULL AND julianday(b.scheduled_at)<julianday(?) overdue,
          b.assignee_id=? owns,b.creator_id=? created,${manage.sql} manages,
          ${projectParticipant('p', 'b.assignee_id')} assigned,
          b.status NOT IN ('approved','claimed') OR ${projectParticipant('p', 'b.reviewer_id', true)} authorized
        FROM creative_briefs b JOIN projects p ON p.org_id=b.org_id AND p.id=b.project_id
        JOIN users u ON u.id=b.assignee_id LEFT JOIN changes c ON c.ref=b.id
        WHERE ${read.sql} AND p.archived=0 AND b.status IN ('draft','review','approved','claimed')
          AND (? IS NULL OR p.id=?)
      ), ranked AS (
        SELECT *,COUNT(*) OVER () total,SUM(overdue) OVER () past_due,SUM(status='claimed') OVER () unconfirmed,
          ROW_NUMBER() OVER (ORDER BY CASE
            WHEN status='claimed' AND owns THEN 0
            WHEN NOT assigned OR NOT authorized THEN 1
            WHEN (status='review' AND manages) OR (status='approved' AND owns) OR (returned AND (owns OR created)) THEN 2
            WHEN overdue THEN 3
            WHEN status<>'draft' OR returned THEN 4 ELSE 5 END,
            scheduled_at IS NULL,julianday(scheduled_at),ref) position
        FROM visible
      )
      SELECT * FROM ranked WHERE ? IS NULL OR position>(SELECT position FROM ranked WHERE ref=?)
      ORDER BY position LIMIT ?`,
    )
      .bind(
        a.orgId,
        ...feedback.params,
        new Date().toISOString(),
        write ? a.userId : null,
        write ? a.userId : null,
        ...manage.params,
        ...read.params,
        project?.id ?? null,
        project?.id ?? null,
        p.cursor ?? null,
        p.cursor ?? null,
        p.limit,
      )
      .all<Brief>()
    if (p.cursor && !results.length)
      throw new AppError(
        'INVALID_CURSOR',
        local(a, 'Refresh the content queue.', 'Tải lại danh sách nội dung.'),
      )
    const { total = 0, past_due = 0, unconfirmed = 0 } = results[0] ?? {}
    const items = results.map((b) => {
      const { ref, title, version, status, format, media_count, scheduled_at, project_name, assignee_name } =
        b
      const guide = guidance(a, b)
      const state = b.returned
        ? local(a, 'Returned for edits', 'Cần sửa')
        : {
            draft: local(a, 'Draft', 'Đang soạn'),
            review: local(a, 'In review', 'Chờ duyệt'),
            approved: local(a, 'Approved', 'Đã duyệt'),
            claimed: local(a, 'No receipt yet', 'Chưa có biên nhận'),
          }[status]
      return {
        ref,
        title,
        version,
        status,
        format,
        media_count,
        scheduled_at,
        project_name,
        assignee_name,
        overdue: !!b.overdue,
        context: [project_name, assignee_name, state, b.overdue && local(a, 'Overdue', 'Quá giờ')]
          .filter(Boolean)
          .join(' · '),
        ...guide,
        ...(b.feedback ? { feedback: b.feedback } : {}),
        ...(guide.action === 'review' ? { review_url: reviewUrl(e, ref, version) } : {}),
      }
    })
    const last = results.at(-1)
    return {
      total,
      items,
      next_cursor: last && last.position < total ? last.ref : null,
      summary: total
        ? local(
            a,
            `${total} open, ${past_due} overdue, ${unconfirmed} awaiting receipts.`,
            `Còn ${total} nội dung, ${past_due} quá giờ, ${unconfirmed} chờ biên nhận.`,
          )
        : local(a, 'No open briefs.', 'Không còn nội dung cần xử lý.'),
    }
  },
)
