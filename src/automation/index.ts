import { Hono } from 'hono'
import type { Actor, Env, Tool } from '../shared.js'
import { destinationTools } from './destination-tools.js'
import { scheduleTools } from './schedules.js'
import { fileTools } from './files.js'
import { fileRoutes } from './file-routes.js'
import { csvRoutes, csvTools } from './csv.js'

export { runScheduled } from './scheduler.js'
export const automationTools: Record<string, Tool> = {
  ...scheduleTools,
  ...destinationTools,
  ...fileTools,
  ...csvTools,
}
export const automationRoutes = new Hono<{ Bindings: Env; Variables: { actor: Actor } }>()
  .route('/', fileRoutes)
  .route('/', csvRoutes)
