import { Hono } from 'hono'
import { z } from 'zod'
import { AppError, isEnabled, mutate, type Actor, type Env, type Tool } from '../shared.js'
import { admin, checkFeature, unavailable } from './common.js'
import { csvKind, formats, prepareBatch, type CsvKind } from './csv-rows.js'
import { snapshot } from './csv-export.js'
import { attachment } from './file-routes.js'

const read = { scope: 'org:admin', feature: 'imports' }
const write = { ...read, write: true }
const jobRef = { job_ref: z.uuid() }
const source = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9._-]+$/)
const pathFor = (org: string, id: string) => org + '/imports/' + id
const expiration = () => new Date(Date.now() + 3600000).toISOString()

export async function csvEnabled(env: Env, actor: Actor, kind: string) {
  if (kind !== 'leads') return isEnabled(env, actor.orgId, kind)
  return (await isEnabled(env, actor.orgId, 'crm')) && isEnabled(env, actor.orgId, 'customers')
}

async function checkKind(env: Env, actor: Actor, kind: CsvKind) {
  if (!(await csvEnabled(env, actor, kind)))
    throw new AppError('FEATURE_DISABLED', 'An administrator can enable this feature.', 403)
}

type Job = {
  id: string
  kind: CsvKind
  source: string
  direction: 'imports' | 'exports'
  digest: string
  status: string
  created_at: string
  expires_at: string
  row_count: number
  skipped: number
  row_offset: number
}

async function jobFor(env: Env, actor: Actor, id: string) {
  admin(actor)
  const job = await env.DB.prepare(
    `SELECT j.* FROM csv_jobs j JOIN memberships m ON m.user_id=j.user_id AND m.org_id=j.org_id
    WHERE j.org_id=? AND j.user_id=? AND j.id=? AND m.active=1 AND m.role=?`,
  )
    .bind(actor.orgId, actor.userId, id, actor.role)
    .first<Job>()
  if (!job) throw unavailable()
  await checkFeature(env, actor, job.direction)
  await checkKind(env, actor, job.kind)
  return job
}

function stale() {
  return new AppError('STALE_PREVIEW', 'The data, permissions or preview changed. Generate a fresh preview.', 409)
}

export const csvTools: Record<string, Tool> = {
  imports_template: {
    ...read,
    description:
      'Get the exact UTF-8 CSV header. Use @external_id to reference an earlier row from the same source. Leads and customers share external IDs.',
    input: z.strictObject({ kind: csvKind }),
    async run(env, actor, a) {
      admin(actor)
      await checkKind(env, actor, a.kind)
      return {
        header: formats[a.kind as CsvKind],
        max_rows: 25,
        order: csvKind.options,
        member_policy: 'member invitations only, no email',
      }
    },
  },
  imports_preview: {
    ...write,
    description:
      'Validate up to 25 UTF-8 CSV rows in a private batch. Returns line errors or a digest to confirm. No implicit role changes.',
    input: z.strictObject({ kind: csvKind, source, csv: z.string().min(1).max(150000) }),
    async run(env, actor, a) {
      admin(actor)
      await checkKind(env, actor, a.kind)
      const id = crypto.randomUUID(),
        created = new Date().toISOString()
      const batch = await prepareBatch(env, actor, a.source, a.kind, a.csv, id, created)
      const { digest, row_count, create, skipped, skipped_rows, errors } = batch
      if (errors.length) return { valid: false, row_count, create, skipped, skipped_rows, errors }
      const expires = expiration()
      await env.FILES.put(pathFor(actor.orgId, id), new TextEncoder().encode(a.csv).buffer)
      await mutate(
        env,
        actor,
        [
          env.DB.prepare(
            `INSERT INTO csv_jobs
        (id,org_id,user_id,direction,kind,source,digest,status,created_at,expires_at,row_count,skipped)
        VALUES(?,?,?,'imports',?,?,?,'preview',?,?,?,?)`,
          ).bind(id, actor.orgId, actor.userId, a.kind, a.source, digest, created, expires, row_count, skipped),
        ],
        'csv_job',
        id,
        'imports_preview',
      )
      return { valid: true, job_ref: id, digest, row_count, create, skipped, skipped_rows, expires_at: expires }
    },
  },
  imports_apply: {
    ...write,
    description:
      'Apply a confirmed private preview atomically. Replaying a completed batch creates no duplicate rows.',
    input: z.strictObject({ ...jobRef, digest: z.string().regex(/^[a-f0-9]{64}$/) }),
    async run(env, actor, a) {
      const job = await jobFor(env, actor, a.job_ref)
      if (job.direction !== 'imports' || job.digest !== a.digest) throw stale()
      if (job.status === 'applied') return { job_ref: job.id, created: 0, skipped: job.row_count }
      if (job.status !== 'preview' || Date.parse(job.expires_at) <= Date.now()) throw stale()
      const blob = await env.FILES.get(pathFor(actor.orgId, job.id))
      if (!blob) throw stale()
      const csv = new TextDecoder('utf-8', { ignoreBOM: true }).decode(await blob.arrayBuffer())
      const batch = await prepareBatch(env, actor, job.source, job.kind, csv, job.id, job.created_at)
      if (batch.digest !== job.digest || batch.errors.length) throw stale()
      const claim = env.DB.prepare(
        `UPDATE csv_jobs SET status='applied' WHERE org_id=? AND user_id=? AND id=?
        AND status='preview' AND digest=? AND expires_at>?`,
      ).bind(actor.orgId, actor.userId, job.id, job.digest, new Date().toISOString())
      await mutate(env, actor, [claim, ...batch.statements], 'csv_job', job.id, 'imports_apply')
      return { job_ref: job.id, created: batch.create, skipped: batch.skipped }
    },
  },
  jobs_get: {
    ...read,
    description: 'Check your import or export batch and reconciliation counts.',
    input: z.strictObject(jobRef),
    async run(env, actor, a) {
      const j = await jobFor(env, actor, a.job_ref)
      return {
        job_ref: j.id,
        kind: j.kind,
        status: j.status,
        direction: j.direction,
        row_count: j.row_count,
        skipped: j.skipped,
        expires_at: j.expires_at,
      }
    },
  },
  jobs_cancel: {
    ...write,
    description: 'Cancel an unapplied CSV preview or invalidate an export.',
    input: z.strictObject(jobRef),
    async run(env, actor, a) {
      const j = await jobFor(env, actor, a.job_ref)
      await mutate(
        env,
        actor,
        [
          env.DB.prepare(
            `UPDATE csv_jobs SET status='cancelled' WHERE org_id=? AND id=?
        AND user_id=? AND status IN ('preview','ready')`,
          ).bind(actor.orgId, j.id, actor.userId),
        ],
        'csv_job',
        j.id,
        'jobs_cancel',
      )
      if (j.direction === 'imports') await env.FILES.delete(pathFor(actor.orgId, j.id))
      return { job_ref: j.id, status: 'cancelled' }
    },
  },
  exports_create: {
    ...write,
    feature: 'exports',
    description:
      'Prepare up to 500 current authorized rows. Download privately within an hour. Use next_offset to continue. For leads and customers restart if revision changes between pages.',
    input: z.strictObject({ kind: csvKind, offset: z.number().int().min(0).max(1000000).default(0) }),
    async run(env, actor, a) {
      admin(actor)
      await checkKind(env, actor, a.kind)
      const id = crypto.randomUUID(),
        expires = expiration()
      const { digest, row_count, next_offset, revision } = await snapshot(env, actor, a.kind, a.offset)
      await mutate(
        env,
        actor,
        [
          env.DB.prepare(
            `INSERT INTO csv_jobs
        (id,org_id,user_id,direction,kind,source,digest,status,created_at,expires_at,row_count,skipped,row_offset)
        VALUES(?,?,?,'exports',?,'',?,'ready',?,?,?,0,?)`,
          ).bind(
            id,
            actor.orgId,
            actor.userId,
            a.kind,
            digest,
            new Date().toISOString(),
            expires,
            row_count,
            a.offset,
          ),
        ],
        'csv_job',
        id,
        'exports_create',
      )
      return {
        job_ref: id,
        download_path: '/v1/exports/' + id + '/content',
        expires_at: expires,
        digest,
        row_count,
        next_offset,
        revision,
      }
    },
  },
}

export const csvRoutes = new Hono<{ Bindings: Env; Variables: { actor: Actor } }>()
export async function exportFile(env: Env, a: Actor, id: string) {
  const job = await jobFor(env, a, id)
  if (job.direction !== 'exports' || job.status !== 'ready' || Date.parse(job.expires_at) <= Date.now())
    throw unavailable()
  // Recompute under today's permissions rather than returning a previously authorized attachment.
  const { csv, digest } = await snapshot(env, a, job.kind, job.row_offset)
  if (digest !== job.digest) throw stale()
  return { name: job.kind + '.csv', bytes: new TextEncoder().encode(csv).buffer }
}

csvRoutes.get('/exports/:id/content', async (c) => {
  const { name, bytes } = await exportFile(c.env, c.get('actor'), c.req.param('id'))
  return attachment(bytes, name, 'text/csv; charset=utf-8')
})
