import { z } from 'zod'
import type { Actor, Tool } from './shared.js'
import { local } from './work/access.js'
import { normalize, ref } from './work/core.js'

// Only point agents to operations advertised to this principal in this organization.
const paths = [
  [
    'day',
    'Việc hôm nay',
    'My day',
    'deadline hạn chót hạn việc giao việc nhắc lịch nhắc nhở công việc assign progress schedule',
    'my_day tasks_find tasks_get tasks_create tasks_update tasks_complete tasks_reopen schedules_list',
  ],
  [
    'standup',
    'Họp đầu ngày và gỡ vướng',
    'Team check-in and blockers',
    'standup stand-up progress team blocker blocked overdue dependency handoff họp nhanh giao ban ai bị kẹt chờ vướng trễ hạn bàn giao phụ thuộc',
    'reports_render tasks_find tasks_get members_find tasks_assign tasks_update',
  ],
  [
    'handoff',
    'Bàn giao thiết kế và lập trình',
    'Design and development handoffs',
    'designer mockup figma coding developer dev code pull request kỹ thuật bản vẽ file nhận bàn giao',
    'tasks_handoff tasks_get files_list files_open tasks_comment tasks_update',
  ],
  [
    'reply',
    'Trả lời tin nhắc',
    'Reply to a private reminder',
    'nhắc lại xong rồi dời giờ vướng mắc reminder snooze reply reschedule done stuck',
    'whoami deliveries_status tasks_get reminders_snooze tasks_update tasks_complete',
  ],
  [
    'reminders',
    'Nhắc việc riêng',
    'Private reminders',
    'reminder nhắc việc nhắc lịch schedule email dewee zalo discord telegram pause snooze delivery kết nối connect',
    'schedules_list delivery_targets_list reminders_connect delivery_targets_choose schedules_set schedules_pause reminders_snooze schedules_workday deliveries_status reminders_unlink delivery_targets_set',
  ],
  [
    'group-reminders',
    'Nhắc việc trong nhóm',
    'Group reminders',
    'nhóm group channel kênh zalo discord nhắc việc tiến độ timeline digest',
    'group_reminders_list group_reminders_preview group_reminders_set group_reminders_remove',
  ],
  [
    'customers',
    'Chăm sóc khách hàng',
    'Customer care',
    'account client followup lead cơ hội khách tiềm năng chăm sóc liên hệ follow up crm',
    'account_followups crm_overview customers_find customers_get customers_create customers_update customers_add_contact leads_create crm_update crm_history',
  ],
  [
    'quality',
    'Hồ sơ khách hàng',
    'Customer records',
    'gộp trùng lặp dữ liệu tập đoàn phân khúc custom fields segment duplicate relationship',
    'customers_duplicates customers_tree customers_relate relations_list relations_link relations_unlink segments_create fields_create customers_consolidate',
  ],
  [
    'projects',
    'Quản lý dự án',
    'Project planning',
    'kanban gantt timeline dashboard biểu đồ bảng điều khiển project team dự án thành viên nhóm tiến độ',
    'teams_list members_find projects_list projects_get projects_start projects_create projects_update tasks_create reports_overview reports_team reports_project reports_member reports_render reports_dashboard projects_activity',
  ],
  [
    'recognition',
    'Ghi nhận đóng góp',
    'Contribution recognition',
    'đóng góp ghi nhận khen cảm ơn tuyên dương công sức tổng kết contribution recognition kudos thanks credit appreciate',
    'recognitions_summary recognitions_record recognitions_withdraw members_find projects_list tasks_find',
  ],
  [
    'calendar',
    'Lịch hẹn',
    'Calendar',
    'cuộc họp tuần hẹn meeting appointment',
    'calendar_list meetings_create meetings_update',
  ],
  [
    'content',
    'Duyệt nội dung',
    'Content review',
    'zernio multix studix social marketing post publish publication review content duyệt bài đăng bàn giao chiến dịch photo image video motion media ảnh sản xuất',
    'briefs_queue briefs_list briefs_create briefs_update briefs_advance briefs_resume briefs_reassign',
  ],
  [
    'sales',
    'Báo giá và bán hàng',
    'Sales and quotes',
    'deal quote contract order product báo giá hợp đồng đơn hàng sản phẩm voucher',
    'sales_summary sales_get products_create products_update vouchers_create loyalty_tiers_create documents_create documents_update deals_create deals_move quotes_create quotes_decide contracts_create contracts_sign orders_create orders_update',
  ],
  [
    'service',
    'Hỗ trợ sau bán hàng',
    'Customer support',
    'ticket survey khiếu nại khảo sát dịch vụ',
    'sales_summary tickets_create tickets_update surveys_record',
  ],
  [
    'cash',
    'Thu chi và công nợ',
    'Cash and invoices',
    'kế toán accounting receivable payable balance balances debt invoice công nợ phải thu phải trả chi tiền đối soát tài chính thanh toán hóa đơn expense revenue doanh thu chốt tháng khóa sổ hạn mức close period limit',
    'finance_due finance_report finance_list invoices_create cash_record invoices_void finance_policy_set finance_period_set',
  ],
  [
    'budget',
    'Ngân sách và mua hàng',
    'Budgets and purchasing',
    'ngân sách vendor nhà cung cấp mua đối tác',
    'finance_report finance_list cost_centers_create budgets_set vendors_create vendors_update purchases_create purchases_update',
  ],
  [
    'time',
    'Chấm công và lương',
    'Time and payroll',
    'ca làm timesheet tiền lương duyệt công nhân sự',
    'attendance_list attendance_record attendance_correct attendance_decide payroll_list payroll_draft payroll_update',
  ],
  [
    'goals',
    'Mục tiêu và kết quả',
    'Goals and results',
    'kpi okr chỉ số theo dõi hiệu suất',
    'goals_list goals_create goals_history goals_checkin goals_decide',
  ],
  [
    'forecast',
    'Dự báo doanh thu',
    'Revenue forecast',
    'dự báo doanh thu phễu conversion',
    'sales_forecast sales_summary deals_set_close_date',
  ],
  [
    'files',
    'Tệp và dữ liệu',
    'Files and data',
    'tài liệu file excel csv tải lên xuất nhập',
    'files_list files_open files_prepare_upload files_finalize files_link imports_template imports_preview imports_apply jobs_get jobs_cancel exports_create',
  ],
  [
    'members',
    'Thành viên và quyền truy cập',
    'Members and access',
    'mời invite người mới nghỉ việc thôi việc offboarding vai trò role phân quyền quyền permission chia sẻ share',
    'teams_list teams_create teams_update teams_set_member members_find members_invites members_invite members_cancel_invite members_set_role members_reassign members_deactivate access_inspect access_grant access_revoke',
  ],
  [
    'start',
    'Bắt đầu cho người mới',
    'Getting started',
    'người mới bắt đầu làm quen onboarding hướng dẫn sử dụng tutorial welcome',
    'whoami my_day tasks_update tasks_complete schedules_set teams_create members_invite teams_set_member projects_start projects_create tasks_create',
  ],
  [
    'archive',
    'Lưu trữ và khôi phục',
    'Archive and restore',
    'lưu trữ khôi phục xóa nhầm delete undo restore archived',
    'customers_archive customers_restore projects_archive projects_restore tasks_archive tasks_restore teams_archive teams_restore sales_archive sales_restore',
  ],
  [
    'settings',
    'Tính năng và kết nối',
    'Features and connections',
    'công ty đổi tên company organization cài đặt bật tắt tạm dừng feature ứng dụng kết nối connection oauth nhật ký audit settings',
    'whoami organizations_create organizations_update features_list features_set connections_list connections_revoke activity_list events_poll',
  ],
]
const queueReads = new Map([
  ['handoff', 'tasks_handoff'],
  ['cash', 'finance_due'],
  ['customers', 'account_followups'],
  ['content', 'briefs_queue'],
])
// Newcomers use everyday words, so only whole phrases lead here. “Mời người mới” asks for an invitation instead.
const starting =
  /(?<!(moi|them) )nguoi moi|bat dau|lam quen|onboarding|huong dan su dung|getting started|get started|first (steps?|day)|new here|tutorial|^(help|tro giup|huong dan|how to use|cach dung|cach su dung)( topbxb)?$/g
// People who say this about themselves need the first steps, whatever else they mention.
const newHere = /first day|ngay dau( tien| di lam)|lam quen|new here|(toi|minh|em|i am|i m) (la |a )?(nguoi )?(moi|new)\b/
const filler = new Set(
  'toi minh em la cho voi ve cua trong tu dau nhu the nao gi giup hay topbxb with for me my the to in on of about from do is am at this and please help'.split(' '),
)
const workplace = /\b(o|tai|voi|vao|trong|cua|at|this|the|my) (cong ty|company)\b/g
// One Vietnamese syllable means little without its neighbour: “dùng” is not “nội dung”.
const syllable = /^(ngh?|nh|ch|gh|gi|kh|ph|qu|th|tr|[bcdghklmnprstvx])?[aeiouy]{1,3}(ng|nh|ch|[cmnpt])?$/
export const guideInput = { query: ref.optional(), limit: z.number().int().min(1).max(24).default(6) }
export function guide(a: Actor, input: z.infer<z.ZodObject<typeof guideInput>>, tools: [string, Tool][]) {
  const allowed = new Map(tools)
  const asked = normalize(input.query ?? '').trim()
  // “Cách dùng voucher” asks about vouchers. The words of the question would match other workflows.
  const topic = asked.replace(/\b(cach dung|cach|lam sao|lam the nao|how (do i|to))\b/g, ' ').trim()
  const split = (text: string) => text.split(/[^a-z0-9_]+/).filter((x) => x.length > 1)
  const begins = asked.search(starting) >= 0
  // “Bắt đầu dự án mới” is about a project. What is left after the phrase decides.
  const rest = begins ? split(topic.replace(starting, ' ').replace(workplace, ' ')).filter((x) => !filler.has(x)) : []
  const terms = rest.length ? rest : split(topic || asked)
  const ranked = paths
    .map(([key, vi, en, tags, names]) => {
      const steps = names
        .split(' ')
        .filter((n) => allowed.has(n))
        .map((name) => ({ name, write: !!allowed.get(name)!.write }))
      const text = normalize([key, vi, en, tags, ...steps.map((t) => t.name)].join(' ')).replace(/[^a-z0-9]+/g, ' ')
      const words = new Set(text.split(' '))
      const pair = (x: string, i: number) => ` ${text} `.includes(` ${x} ${terms[i + 1]} `)
      const matched = terms.reduce(
        (s, x, i) =>
          s +
          Number(words.has(x)) +
          (pair(x, i) ? 0.5 : 0) +
          (steps.some((t) => t.name === x) ? 10 : 0),
        0,
      )
      const named = terms.some((x, i) => pair(x, i) || (words.has(x) && !syllable.test(x)))
      const rank = key === 'start' ? Number(begins) : matched
      const queue = queueReads.get(key)
      const hint =
        queue && allowed.has(queue)
          ? { name: queue, arguments: { limit: 3 } }
          : key === 'standup' && allowed.has('reports_render')
            ? { name: 'reports_render', arguments: { view: 'standup' } }
            : key === 'reply' && allowed.has('deliveries_status')
              ? { name: 'deliveries_status', arguments: { include_task: true } }
              : key === 'start' && allowed.has('my_day')
                ? { name: 'my_day', arguments: {} }
                : undefined
      return { key, title: local(a, en, vi), steps, ...(hint ? { suggested_read: hint } : {}), rank, named }
    })
    .filter((r) => r.steps.length)
  // First steps lead unless the rest of the request names another workflow.
  const first = ranked.find((r) => r.key === 'start')
  if (first && begins && (newHere.test(asked) || !rest.length || !ranked.some((r) => r !== first && r.named)))
    first.rank = Infinity
  const items = ranked
    .filter(
      (r) =>
        (!terms.length || r.rank > 0) &&
        (!['standup', 'reply', 'handoff', 'start'].includes(r.key) || (terms.length && r.suggested_read)),
    )
    .sort((a, b) => b.rank - a.rank)
    .slice(0, input.limit)
  return {
    items: items.map(({ rank, named, ...item }) => item),
    // An unknown phrase still shows what this person can ask for.
    ...(items.length ? {} : { available: ranked.map(({ key, title }) => ({ key, title })) }),
    summary: items.length
      ? local(
          a,
          'Choose the smallest useful step. Read before writing.',
          'Chọn bước phù hợp. Đọc thông tin mới nhất trước khi thay đổi.',
        )
      : local(
          a,
          'Nothing matched. Search again with a title from available, or check your access in whoami.',
          'Chưa có mục phù hợp. Tìm lại bằng một tên trong available hoặc xem quyền của bạn qua whoami.',
        ),
  }
}
