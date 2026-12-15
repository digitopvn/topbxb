import { fileAccess } from '../automation/files.js'
import { isEnabled, type Actor, type Env } from '../shared.js'

type Note = { task_id: string; note: string; note_version: number; author: string }
type Asset = {
  task_id: string
  file_ref: string
  version: number
  name: string
  created_at: string
  root_id: string
}

// Expand just this page. Secondary links pin the linked version and never grant
// access to a hidden source. A direct upload supersedes its own earlier versions.
export async function handoffEvidence(env: Env, a: Actor, ids: string[]) {
  const filesOn = await isEnabled(env, a.orgId, 'files')
  const targets = JSON.stringify([...new Set(ids)])
  const tasks = fileAccess(a, 'task')
  const statements = [
    env.DB.prepare(
      `${tasks.cte}, ranked AS (
    SELECT c.task_id, substr(c.note,1,360) note,c.version note_version,u.name author,
      row_number() OVER (PARTITION BY c.task_id ORDER BY c.version DESC) pos
    FROM contributions c JOIN users u ON u.id=c.user_id
    WHERE c.org_id=? AND c.task_id IN (SELECT value FROM json_each(?))
      AND c.task_id IN (SELECT id FROM visible) AND c.note IS NOT NULL)
    SELECT * FROM ranked WHERE pos=1`,
    ).bind(...tasks.params, a.orgId, targets),
  ]
  if (filesOn)
    for (const kind of ['task', 'project', 'customer'] as const) {
      const source = fileAccess(a, kind)
      // A project or customer link can point at several visible tasks on one page.
      statements.push(
        env.DB.prepare(
          `${source.cte}, targets AS (SELECT value id FROM json_each(?)),
      matches AS (
        SELECT l.entity_id task_id,f.id file_ref,f.name,f.version,f.root_id,f.created_at
        FROM files f JOIN file_links l ON l.org_id=f.org_id AND l.file_id=f.id AND l.kind='task'
        WHERE l.entity_id IN (SELECT id FROM targets) AND f.org_id=? AND f.status='ready' AND ${source.sql}
        UNION ALL
        SELECT f.entity_id,f.id,f.name,f.version,f.root_id,f.created_at FROM files f
        WHERE f.kind='task' AND f.entity_id IN (SELECT id FROM targets) AND f.org_id=? AND f.status='ready' AND ${source.sql}
      ), latest AS (SELECT *,row_number() OVER(PARTITION BY task_id,root_id ORDER BY version DESC) revision FROM matches),
      ranked AS (SELECT *,row_number() OVER(PARTITION BY task_id ORDER BY created_at DESC,file_ref) pos FROM latest WHERE revision=1)
      SELECT * FROM ranked WHERE pos<=4`,
        ).bind(...source.params, targets, a.orgId, a.orgId),
      )
    }
  const [notes, ...assets] = await env.DB.batch<Asset | Note>(statements)
  const latest = new Map((notes.results as Note[]).map((row) => [row.task_id, row]))
  const byTask = new Map<string, Asset[]>()
  for (const file of assets.flatMap((r) => r.results as Asset[])) {
    const rows = byTask.get(file.task_id) ?? []
    rows.push(file)
    byTask.set(file.task_id, rows)
  }
  return (id: string) => {
    const note = latest.get(id)
    const files = (byTask.get(id) ?? []).sort(
      (a, b) => b.created_at.localeCompare(a.created_at) || a.file_ref.localeCompare(b.file_ref),
    )
    return {
      ...(note ? { note: note.note, note_version: note.note_version, note_author: note.author } : {}),
      ...(filesOn
        ? {
            files: files.slice(0, 3).map(({ file_ref, name, version }) => ({ file_ref, name, version })),
            more_files: files.length > 3,
          }
        : {}),
    }
  }
}
