import { type Actor, type Env } from '../shared.js'
import { visibility } from '../work/access.js'
import { sha256 } from './common.js'
import { type CsvKind } from './csv-rows.js'

function exportQuery(a: Actor, kind: CsvKind) {
  const customer = visibility(a, 'customer', 'c')
  const task = visibility(a, 'task', 't')
  const project = visibility(a, 'project', 'p')
  const visibleTasks = `SELECT t.* FROM tasks t JOIN projects q ON q.org_id=t.org_id AND q.id=t.project_id
    WHERE ${task.sql} AND t.archived=0 AND q.archived=0`
  switch (kind) {
    case 'members':
      return {
        columns: 'email,name,role,status',
        sql: `SELECT u.email,u.name,m.role,CASE WHEN m.active THEN 'active' ELSE 'inactive' END status
          FROM memberships m JOIN users u ON u.id=m.user_id WHERE m.org_id=?
          UNION ALL SELECT email,NULL,role,'invited' FROM invites WHERE org_id=? ORDER BY email`,
        params: [a.orgId, a.orgId],
      }
    case 'leads':
    case 'customers': {
      const leads = kind === 'leads'
      const profile = leads
        ? `JOIN crm_profiles p ON p.org_id=c.org_id AND p.customer_id=c.id
           AND p.stage IN ('new','contacted','qualified')
           AND NOT EXISTS (SELECT 1 FROM feature_overrides f WHERE f.org_id=c.org_id AND f.feature='crm' AND f.enabled=0)`
        : ''
      return {
        columns:
          'ref,name,kind,owner,email,phone,notes,next_step,source,external_id' +
          (leads ? ',stage,lead_source,next_on' : ''),
        sql: `SELECT c.id ref,c.name,c.kind,u.email owner,c.email,c.phone,c.notes,c.next_step,i.source,i.external_id
          ${leads ? ',p.stage,p.source lead_source,p.next_on' : ''}
          FROM customers c LEFT JOIN users u ON u.id=c.owner_id
          ${profile}
          LEFT JOIN import_rows i ON i.org_id=c.org_id AND i.kind='customers' AND i.entity_id=c.id
          WHERE ${customer.sql} AND c.archived=0 ORDER BY c.id`,
        params: customer.params,
      }
    }
    case 'projects':
      return {
        columns: 'ref,name,team,customer,description,source,external_id',
        sql: `SELECT p.id ref,p.name,g.name team,c.id customer,p.description,i.source,i.external_id
          FROM projects p JOIN teams g ON g.org_id=p.org_id AND g.id=p.team_id
          LEFT JOIN customers c ON c.id=p.customer_id AND ${customer.sql} AND c.archived=0
          LEFT JOIN import_rows i ON i.org_id=p.org_id AND i.kind='projects' AND i.entity_id=p.id
          WHERE ${project.sql} AND p.archived=0 ORDER BY p.id`,
        params: [...customer.params, ...project.params],
      }
    case 'tasks':
      return {
        columns:
          'ref,title,project,parent,assignee,description,due_at,due_date,timezone,status,progress,blocker,source,external_id',
        sql: `WITH visible AS (${visibleTasks})
          SELECT v.id ref,v.title,v.project_id project,parent.id parent,u.email assignee,v.description,
            v.due_at,v.due_date,v.timezone,v.status,v.progress,v.blocker,i.source,i.external_id
          FROM visible v LEFT JOIN visible parent ON parent.id=v.parent_id
          LEFT JOIN users u ON u.id=v.assignee_id
          LEFT JOIN import_rows i ON i.org_id=v.org_id AND i.kind='tasks' AND i.entity_id=v.id
          ORDER BY v.id`,
        params: task.params,
      }
    case 'relations':
      return {
        columns: 'from_kind,from_ref,to_kind,to_ref,relation',
        sql: `WITH visible AS (
          SELECT id,'task' kind FROM (${visibleTasks})
          UNION ALL SELECT id,'customer' FROM customers c WHERE ${customer.sql} AND c.archived=0
          UNION ALL SELECT id,'project' FROM projects p WHERE ${project.sql} AND p.archived=0)
          SELECT l.from_kind,l.from_id from_ref,l.to_kind,l.to_id to_ref,l.relation FROM entity_links l
          JOIN visible x ON x.id=l.from_id AND x.kind=l.from_kind
          JOIN visible y ON y.id=l.to_id AND y.kind=l.to_kind
          WHERE l.org_id=? ORDER BY l.from_kind,l.from_id,l.to_kind,l.to_id,l.relation`,
        params: [...task.params, ...customer.params, ...project.params, a.orgId],
      }
  }
}

function cell(value: unknown) {
  const text = String(value ?? '')
  // Quoting alone does not prevent spreadsheet formula interpretation.
  const unsafe = /^[\p{White_Space}\p{Cc}\p{Cf}]*[=+@\-＝＋＠－]|^[\r\t\n]/u.test(text)
  return '"' + (unsafe ? "'" : '') + text.replace(/"/g, '""') + '"'
}

export async function snapshot(env: Env, actor: Actor, kind: CsvKind, offset: number) {
  const query = exportQuery(actor, kind)
  const page = env.DB.prepare(query.sql + ' LIMIT 501 OFFSET ?').bind(...query.params, offset)
  const customers = kind === 'leads' || kind === 'customers'
  // Read the page and its change marker from one transaction. Export jobs must
  // not advance the marker and invalidate their own following page.
  const [data, changes] = customers
    ? await env.DB.batch<Record<string, unknown>>([
        page,
        env.DB.prepare(
          `SELECT MAX(seq) revision FROM audit_events WHERE org_id=?
          AND (entity IN ('customer','team','member') OR action='imports_apply'
            OR action GLOB 'members_*' OR action='features_set')`,
        ).bind(actor.orgId),
      ])
    : [await page.all()]
  const results = data.results
  const revision =
    changes && (await sha256(JSON.stringify([actor.orgId, actor.userId, kind, changes.results[0].revision])))
  const rows = results.slice(0, 500)
  const fields = query.columns.split(',')
  const csv =
    '\uFEFF' +
    [query.columns, ...rows.map((row) => fields.map((field) => cell(row[field])).join(','))].join('\r\n') +
    '\r\n'
  return {
    csv,
    digest: await sha256(csv),
    revision,
    row_count: rows.length,
    next_offset: results.length > rows.length ? offset + rows.length : null,
  }
}
