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
    'deadline hạn việc nhắc lịch nhắc nhở công việc progress schedule',
    'my_day tasks_find tasks_get tasks_update schedules_list',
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
    'reminder nhắc việc nhắc lịch schedule email dewee zalo discord telegram pause snooze delivery',
    'schedules_list delivery_targets_list reminders_connect delivery_targets_choose schedules_set schedules_pause reminders_snooze deliveries_status reminders_unlink delivery_targets_set',
  ],
  [
    'customers',
    'Chăm sóc khách hàng',
    'Customer care',
    'account client followup lead cơ hội khách tiềm năng chăm sóc liên hệ follow up crm',
    'account_followups crm_overview customers_find leads_create crm_update crm_history',
  ],
  [
    'quality',
    'Hồ sơ khách hàng',
    'Customer records',
    'gộp trùng lặp dữ liệu tập đoàn phân khúc custom fields segment duplicate relationship',
    'customers_duplicates customers_tree customers_relate segments_create fields_create customers_consolidate',
  ],
  [
    'projects',
    'Quản lý dự án',
    'Project planning',
    'kanban gantt timeline project team dự án thành viên nhóm tiến độ',
    'teams_list members_find projects_list projects_create tasks_create reports_render',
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
    'zernio multix studix social marketing post publish publication review content duyệt bài đăng bàn giao chiến dịch',
    'briefs_queue briefs_list briefs_create briefs_update briefs_advance briefs_resume briefs_reassign',
  ],
  [
    'sales',
    'Báo giá và bán hàng',
    'Sales and quotes',
    'deal báo giá hợp đồng đơn hàng sản phẩm voucher',
    'sales_summary sales_get products_create deals_create deals_move quotes_create quotes_decide contracts_create contracts_sign orders_create orders_update',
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
    'kế toán accounting receivable payable balance balances debt invoice công nợ phải thu phải trả chi tiền đối soát tài chính thanh toán hóa đơn expense revenue doanh thu',
    'finance_due finance_report finance_list invoices_create cash_record invoices_void',
  ],
  [
    'budget',
    'Ngân sách và mua hàng',
    'Budgets and purchasing',
    'ngân sách vendor nhà cung cấp mua đối tác',
    'finance_report finance_list cost_centers_create budgets_set vendors_create purchases_create purchases_update',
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
    'files_list files_open files_prepare_upload files_finalize imports_template imports_preview imports_apply jobs_get exports_create',
  ],
]
const queueReads = new Map([
  ['handoff', 'tasks_handoff'],
  ['cash', 'finance_due'],
  ['customers', 'account_followups'],
  ['content', 'briefs_queue'],
])
export const guideInput = { query: ref.optional(), limit: z.number().int().min(1).max(16).default(6) }
export function guide(a: Actor, input: z.infer<z.ZodObject<typeof guideInput>>, tools: [string, Tool][]) {
  const allowed = new Map(tools)
  const terms = normalize(input.query ?? '')
    .split(/[^a-z0-9_]+/)
    .filter((x) => x.length > 1)
  const items = paths
    .map(([key, vi, en, tags, names]) => {
      const steps = names
        .split(' ')
        .filter((n) => allowed.has(n))
        .map((name) => ({ name, write: !!allowed.get(name)!.write }))
      const words = new Set(
        normalize([key, vi, en, tags, ...steps.map((t) => t.name)].join(' ')).split(/[^a-z0-9]+/),
      )
      const rank = terms.reduce(
        (s, x) => s + Number(words.has(x)) + (steps.some((t) => t.name === x) ? 10 : 0),
        0,
      )
      const queue = queueReads.get(key)
      const hint =
        queue && allowed.has(queue)
          ? { name: queue, arguments: { limit: 3 } }
          : key === 'standup' && allowed.has('reports_render')
            ? { name: 'reports_render', arguments: { view: 'standup' } }
            : key === 'reply' && allowed.has('deliveries_status')
              ? { name: 'deliveries_status', arguments: { include_task: true } }
              : undefined
      return { key, title: local(a, en, vi), steps, ...(hint ? { suggested_read: hint } : {}), rank }
    })
    .filter(
      (r) =>
        r.steps.length &&
        (!terms.length || r.rank > 0) &&
        (!['standup', 'reply', 'handoff'].includes(r.key) || (terms.length && r.suggested_read)),
    )
    .sort((a, b) => b.rank - a.rank)
    .slice(0, input.limit)
  return {
    items: items.map(({ rank, ...item }) => item),
    summary: items.length
      ? local(
          a,
          'Choose the smallest useful step. Read before writing.',
          'Chọn bước phù hợp. Đọc thông tin mới nhất trước khi thay đổi.',
        )
      : local(
          a,
          'Try a shorter keyword or check your access in whoami.',
          'Thử một từ khóa ngắn hơn hoặc xem quyền của bạn qua whoami.',
        ),
  }
}
