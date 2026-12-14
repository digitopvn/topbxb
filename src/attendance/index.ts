import type { Tool } from '../shared.js'
import { payrollTools } from './payroll.js'
import { reports } from './reports.js'
import { shiftTools } from './shifts.js'

export const attendanceTools: Record<string, Tool> = { ...shiftTools, ...payrollTools, ...reports }
