import { digest } from '../shared.js'
import type { Message, Schedule } from './reminder-candidates.js'
import { reminderCompany } from './private-gateway.js'

const actions = {
  progress: ['What is the next step?', 'Bước tiếp theo của bạn là gì?'],
  unblock: ['What do you need to get unstuck?', 'Bạn cần hỗ trợ gì để gỡ vướng?'],
  finish: ['Can you finish this and confirm when done?', 'Bạn có thể hoàn tất và báo lại khi xong không?'],
  reschedule: [
    'When can you finish? Reply with a new estimate.',
    'Bạn dự kiến khi nào xong? Nhắn lại mốc mới nhé.',
  ],
}

export type Action = keyof typeof actions
export type Snapshot = { actor: Schedule; message: Message }

// No title, blocker, peer, company or free text crosses into a workspace run.
export async function summary(event: string, { message }: Snapshot) {
  const rows = message.tasks
  const blocked = rows.filter((t) => t.status === 'blocked').length
  return {
    revision: await digest(JSON.stringify([event, rows.map((t) => [t.id, t.version, t.progress, t.status])])),
    kind: message.kind,
    progress: Math.round(rows.reduce((n, t) => n + t.progress, 0) / rows.length),
    state: message.kind === 'brief' ? 'summary' : rows[0].status,
    count: rows.length,
    blocked,
  }
}

// Only the private transport sees the actual work. The model chooses an
// appropriate question, never the recipient, title, links or message body.
export function renderReminder({ actor, message }: Snapshot, action?: Action) {
  const vi = actor.locale === 'vi'
  const task = message.tasks[0]
  const company = reminderCompany(actor.company)
  if (!action) return company + '\n' + message.text
  const blocked = vi ? 'Đang bị chặn' : 'Blocked'
  const progress = vi ? 'Tiến độ' : 'Progress'
  const details =
    message.kind === 'brief'
      ? message.text
      : message.text +
        '\n' +
        progress +
        ': ' +
        task.progress +
        '%' +
        (task.status === 'blocked' ? ' · ' + blocked : '')
  const question = actions[action][vi ? 1 : 0]
  return [company, details, question].join('\n')
}
