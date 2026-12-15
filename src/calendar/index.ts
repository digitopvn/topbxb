import type { Tool } from '../shared.js'
import { briefTools } from './handoffs.js'
import { briefsQueue } from './queue.js'
import { appointmentTools } from './appointments.js'
export const calendarTools: Record<string, Tool> = {
  ...appointmentTools,
  ...briefTools,
  briefs_queue: briefsQueue,
}
