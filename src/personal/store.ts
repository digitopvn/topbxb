import { z } from 'zod'
import { guard } from '../commit-policy.js'
import { AppError, type Actor, type Env } from '../shared.js'

export type PersonalContext = { Bindings: Env; Variables: { actor: Actor } }
export const version = z.number().int().nonnegative()
export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value)
  if (!result.success) throw new AppError('INVALID_INPUT', 'Check the fields and try again.', 422)
  return result.data
}

export function changed() {
  return new AppError('WORKSPACE_CHANGED', 'Reload the workspace before continuing.', 409)
}

export function conflict() {
  return new AppError('VERSION_CONFLICT', 'This changed. Refresh before saving again.', 409)
}

// Private content and even references stay out of the organization audit feed and outbox.
export async function guarded(env: Env, actor: Actor, statements: D1PreparedStatement[]) {
  try {
    const [, , ...results] = await env.DB.batch<Record<string, unknown>>([
      guard(env, actor),
      env.DB.prepare('DELETE FROM write_guard'),
      ...statements,
    ])
    return results.map((r) => r.results)
  } catch (error) {
    if (/CHECK constraint failed: ok|write_guard/i.test(String(error))) throw changed()
    throw error
  }
}

type Edit =
  | {
      table: 'personal_profiles'
      id?: never
      fields: { display_name: string; bio: string; job_title: string; avatar: string }
    }
  | { table: 'personal_notes'; id: string; fields: { title: string; body: string; archived: number } }
  | { table: 'personal_documents'; id: string; fields: { name: string; archived: number } }

// Column names only come from explicit server-side field maps. Read the result in the
// same transaction so an identical retry can recover a lost response without a new edit.
export async function save(env: Env, actor: Actor, expected: number, { table, id, fields }: Edit) {
  const keys = id === undefined ? ['org_id', 'user_id'] : ['org_id', 'user_id', 'id']
  const scope = id === undefined ? [actor.orgId, actor.userId] : [actor.orgId, actor.userId, id]
  const where = keys.map((key) => key + '=?').join(' AND ')
  const columns = Object.keys(fields),
    values = Object.values(fields)
  const now = new Date().toISOString()
  const write =
    expected === 0
      ? env.DB.prepare(
          `INSERT INTO ${table} (${keys},${columns},updated_at)
        VALUES (${[...keys, ...columns].map(() => '?')},?) ON CONFLICT(${keys}) DO NOTHING`,
        ).bind(...scope, ...values, now)
      : env.DB.prepare(
          `UPDATE ${table} SET ${columns.map((k) => k + '=?')},updated_at=?,version=version+1
        WHERE ${where} AND version=?`,
        ).bind(...values, now, ...scope, expected)
  const [, [saved]] = await guarded(env, actor, [
    write,
    env.DB.prepare(
      `SELECT version FROM ${table} WHERE ${where} AND ${columns.map((k) => k + '=?').join(' AND ')}`,
    ).bind(...scope, ...values),
  ])
  if (saved?.version !== expected + 1) throw conflict()
  return { id, version: expected + 1 }
}
