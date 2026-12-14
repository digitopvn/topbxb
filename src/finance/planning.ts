import { z } from 'zod'
import { AppError } from '../shared.js'
import { getVisibleEntity, local } from '../work/access.js'
import { note, ref, version } from '../work/core.js'
import { check, conflict, finance, money, period, resolve, save } from './core.js'

const initial = { expected_version: z.number().int().nonnegative().default(0) }
const terms = { contact: ref.optional(), terms: note.optional() }
export const planningTools = {
  cost_centers_create: finance(
    'Create a cost center, optionally for an active project.',
    { name: ref, project_ref: ref.optional() },
    true,
    async (e, a, p) => {
      const project = p.project_ref ? await getVisibleEntity(e, a, 'project', p.project_ref, true) : null
      const id = crypto.randomUUID()
      await save(
        e,
        a,
        'cost_centers_create',
        'cost_center',
        id,
        [
          e.DB.prepare('INSERT INTO finance_centers(org_id,id,name,project_id) VALUES(?,?,?,?)').bind(
            a.orgId,
            id,
            p.name,
            project?.id ?? null,
          ),
        ],
        project ? [check(e, a, '? IN (SELECT id FROM projects_live)', project.id)] : [],
      )
      return { ref: id, name: p.name, version: 1 }
    },
  ),
  vendors_create: finance(
    'Register a supplier or partner with versioned terms and an optional company.',
    { name: ref, kind: z.enum(['vendor', 'partner']).default('vendor'), customer_ref: ref.optional(), ...terms },
    true,
    async (e, a, p) => {
      const customer = p.customer_ref ? await getVisibleEntity(e, a, 'customer', p.customer_ref, true) : null
      const id = crypto.randomUUID()
      await save(
        e,
        a,
        'vendors_create',
        'vendor',
        id,
        [
          e.DB.prepare('INSERT INTO finance_vendors(org_id,id,name,kind,customer_id) VALUES(?,?,?,?,?)').bind(
            a.orgId,
            id,
            p.name,
            p.kind,
            customer?.id ?? null,
          ),
          e.DB.prepare('INSERT INTO finance_terms(org_id,vendor_id,version,contact,terms) VALUES(?,?,1,?,?)').bind(
            a.orgId,
            id,
            p.contact ?? null,
            p.terms ?? null,
          ),
        ],
        customer ? [check(e, a, '? IN (SELECT id FROM customers_live)', customer.id)] : [],
      )
      return { ref: id, name: p.name, kind: p.kind, version: 1 }
    },
  ),
  vendors_update: finance(
    'Replace supplier contact and terms. Earlier purchases keep their agreed terms.',
    { vendor_ref: ref, ...version, contact: ref.nullable(), terms: note.nullable() },
    true,
    async (e, a, p) => {
      const v = await resolve(e, a, 'vendors', p.vendor_ref)
      if (v.version !== p.expected_version)
        conflict(a, 'Refresh the current supplier terms.', 'Hãy tải lại điều khoản hiện tại của đối tác.')
      await save(
        e,
        a,
        'vendors_update',
        'vendor',
        v.id,
        [
          e.DB.prepare('INSERT INTO finance_terms(org_id,vendor_id,version,contact,terms) VALUES(?,?,?,?,?)').bind(
            a.orgId,
            v.id,
            p.expected_version + 1,
            p.contact,
            p.terms,
          ),
        ],
        [check(e, a, 'EXISTS(SELECT 1 FROM vendors WHERE id=? AND version=?)', v.id, v.version)],
      )
      return { ref: v.id, name: v.name, version: p.expected_version + 1 }
    },
  ),
  budgets_set: finance(
    'Create or revise a monthly cost center plan in whole VND. Use the current version to replace it.',
    {
      center_ref: ref,
      period,
      budget: money,
      planned_inflow: money.default(0),
      assumptions: note.optional(),
      ...initial,
    },
    true,
    async (e, a, p) => {
      const center = await resolve(e, a, 'centers', p.center_ref)
      const id = center.id + ':' + p.period
      await save(
        e,
        a,
        'budgets_set',
        'budget',
        id,
        [
          e.DB.prepare(
            `INSERT INTO finance_budgets(org_id,center_id,period,version,budget,planned_inflow,assumptions)
          SELECT ?,?,?,?,?,?,? WHERE COALESCE((SELECT MAX(version) FROM finance_budgets
            WHERE org_id=? AND center_id=? AND period=?),0)=?`,
          ).bind(
            a.orgId,
            center.id,
            p.period,
            p.expected_version + 1,
            p.budget,
            p.planned_inflow,
            p.assumptions ?? null,
            a.orgId,
            center.id,
            p.period,
            p.expected_version,
          ),
        ],
        [check(e, a, '? IN (SELECT id FROM centers)', center.id)],
        p.period,
      )
      return { ref: id, name: center.name, period: p.period, version: p.expected_version + 1 }
    },
  ),
  finance_policy_set: finance(
    'Owner only. Set the maximum VND commitment or spend an administrator may approve.',
    { threshold: money, ...initial },
    true,
    async (e, a, p) => {
      if (a.role !== 'owner')
        throw new AppError(
          'FORBIDDEN',
          local(a, 'Only the owner can change this limit.', 'Chỉ chủ tổ chức được đổi hạn mức.'),
          403,
        )
      await save(e, a, 'finance_policy_set', 'finance_policy', 'approval', [
        p.expected_version === 0
          ? e.DB.prepare('INSERT INTO finance_policy(org_id,threshold,version) VALUES(?,?,1)').bind(
              a.orgId,
              p.threshold,
            )
          : e.DB.prepare('UPDATE finance_policy SET threshold=?,version=version+1 WHERE org_id=? AND version=?').bind(
              p.threshold,
              a.orgId,
              p.expected_version,
            ),
      ])
      return { ref: 'approval', threshold: p.threshold, version: p.expected_version + 1 }
    },
  ),
}
