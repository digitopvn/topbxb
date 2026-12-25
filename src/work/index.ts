import type { Tool } from '../shared.js'
import { customerTools } from './customers.js'
import { projectTools } from './projects.js'
import { taskWrites } from './task-write.js'
import { tasksHandoff } from './handoff.js'
import { tasksGet } from './tasks.js'
import { reportTools } from './reports.js'
import { dashboardTools } from './dashboard.js'
import { sharingTools } from './sharing.js'
import { recognitionTools } from './recognitions.js'

export { getVisibleEntity, validateAssignee, visibility } from './access.js'
export { deadline } from './core.js'
export const workTools: Record<string, Tool> = {
  ...customerTools,
  ...projectTools,
  ...taskWrites,
  tasks_get: tasksGet,
  tasks_handoff: tasksHandoff,
  ...reportTools,
  ...dashboardTools,
  ...sharingTools,
  ...recognitionTools,
}
