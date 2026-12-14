import { runExports } from './export-tasks.js'
import { runScheduled as reminders } from './automation/index.js'
import type { Env } from './shared.js'

export async function runScheduled(env: Env) {
  const results = await Promise.allSettled([runExports(env), reminders(env)])
  if (results.some((x) => x.status === 'rejected'))
    throw new Error('Scheduled work failed. Inspect the current deployment and database.')
}
