import { z } from 'zod'
import { type Actor, type Env } from '../shared.js'
import { member } from '../work/access.js'
import { ref } from '../work/core.js'
import { unavailable } from './common.js'

export const customerColumns = 'external_id,name,kind,owner,email,phone,notes,next_step'
export type Lead = { id: string; owner: string; source: string; next_on: string | null }

export async function resolveCustomer(
  env: Env,
  a: Actor,
  row: Record<string, string>,
  id: string,
  isLead: boolean,
) {
  const owner = row.owner ? await member(env, a, row.owner) : null
  if (owner?.role === 'viewer') throw unavailable()
  const ownerId = owner?.id ?? a.userId
  return {
    table: 'customers',
    id,
    values: {
      id,
      name: ref.parse(row.name),
      kind: z.enum(['company', 'individual']).parse(row.kind || 'company'),
      owner_id: ownerId,
      email: row.email ? z.email().parse(row.email).toLowerCase() : null,
      phone: row.phone
        ? z
            .string()
            .regex(/^[+\d(][\d() .-]{4,39}$/)
            .parse(row.phone)
        : null,
      notes: row.notes || null,
      next_step: row.next_step || null,
    },
    lead: isLead
      ? {
          id,
          owner: ownerId,
          source: ref.parse(row.lead_source || 'direct'),
          next_on: row.next_on ? z.iso.date().parse(row.next_on) : null,
        }
      : undefined,
  }
}

// Share a bounded JSON input so 25 leads fit in a single D1 batch, including the audit and command.
export function leadStatements(env: Env, a: Actor, leads: Lead[]) {
  if (!leads.length) return []
  const rows = JSON.stringify(leads)
  return [
    env.DB.prepare(
      `INSERT INTO crm_profiles(org_id,customer_id,stage,source,next_on)
       SELECT ?,json_extract(r.value,'$.id'),'new',json_extract(r.value,'$.source'),json_extract(r.value,'$.next_on')
       FROM json_each(?) r JOIN memberships m ON m.org_id=? AND m.user_id=json_extract(r.value,'$.owner')
       WHERE m.active=1 AND m.role<>'viewer' AND NOT EXISTS (
         SELECT 1 FROM feature_overrides WHERE org_id=? AND feature IN ('crm','customers') AND enabled=0)`,
    ).bind(a.orgId, rows, a.orgId, a.orgId),
    // If a feature or an assignee changed during confirmation, roll back the entire import.
    env.DB.prepare('INSERT INTO write_guard(ok) SELECT 0 WHERE changes()<>?').bind(leads.length),
    env.DB.prepare(
      `INSERT INTO crm_history(org_id,customer_id,user_id,stage)
       SELECT ?,json_extract(value,'$.id'),?,'new' FROM json_each(?)`,
    ).bind(a.orgId, a.userId, rows),
  ]
}
