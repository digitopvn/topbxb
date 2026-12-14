import { app } from './app.js'
import { runScheduled } from './automation/index.js'
import type { Env } from './shared.js'
export default {
  fetch: (request: Request, env: Env) => app.fetch(request, env),
  scheduled: async (_event: ScheduledController, env: Env) => runScheduled(env),
}
