import type { Tool } from '../shared.js'
import { briefTools } from './handoffs.js'
import { appointmentTools } from './appointments.js'
export const calendarTools: Record<string, Tool> = { ...appointmentTools, ...briefTools }
