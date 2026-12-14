import type { Tool } from '../shared.js'
import { journeyTools } from './journey.js'
import { crmReads } from './overview.js'
import { identityTools } from './identity.js'
export const crmTools: Record<string, Tool> = { ...journeyTools, ...crmReads, ...identityTools }
