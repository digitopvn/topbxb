import type { Actor, Env } from '../shared.js'
import { source, type Sale } from './access.js'

export function history(
  e: Env,
  a: Actor,
  id: string,
  version: number,
  action: string,
  status: string,
  note?: string,
) {
  return e.DB.prepare(
    'INSERT INTO sales_history(org_id,record_id,version,user_id,action,status,note) VALUES(?,?,?,?,?,?,?)',
  ).bind(a.orgId, id, version, a.userId, action, status, note ?? null)
}

export async function readHistory(e: Env, a: Actor, row: Pick<Sale, 'ref' | 'archived'>) {
  const from = source(a)
  return (
    await e.DB.prepare(
      `SELECT h.version,h.status,h.note,h.action,h.created_at,author.name actor FROM sales_history h
     LEFT JOIN memberships hm ON hm.org_id=h.org_id AND hm.user_id=h.user_id AND hm.active=1
     LEFT JOIN users author ON author.id=hm.user_id
     WHERE h.org_id=? AND h.record_id=? AND EXISTS (SELECT 1 ${from.sql} AND s.id=h.record_id AND s.archived=?)
     ORDER BY h.version DESC LIMIT 100`,
    )
      .bind(a.orgId, row.ref, ...from.params, row.archived)
      .all()
  ).results
}
