import { test } from 'node:test'
import assert from 'node:assert/strict'
import { app } from '../src/app.js'
import { prepareBatch } from '../src/automation/csv-rows.js'
import { invoke } from '../src/catalog.js'
import { digest, mutate, type Actor } from '../src/shared.js'
import { setup } from './fixtures.js'

async function workspace() {
  const state = await setup()
  const { env, owner } = state
  const run = (name: string, args: object, actor = owner) => invoke(env, actor, name, args)
  async function preview(rows: string[], kind = 'leads') {
    const { header } = await run('imports_template', { kind })
    return run('imports_preview', { kind, source: 'events', csv: [header, ...rows].join('\n') })
  }
  const apply = ({ job_ref, digest }: { job_ref: string; digest: string }) =>
    run('imports_apply', { job_ref, digest })
  async function download(path: string, actor: Actor = owner) {
    const token = 'bxb_' + (await digest(crypto.randomUUID()))
    await env.DB.prepare('INSERT INTO api_keys VALUES(?,?,?,?,?,?,?,NULL)')
      .bind(
        crypto.randomUUID(),
        actor.orgId,
        actor.userId,
        'integration',
        await digest('v1:' + token),
        JSON.stringify(actor.scopes),
        new Date(Date.now() + 60000).toISOString(),
      )
      .run()
    return app.request(path, { headers: { Authorization: 'Bearer ' + token } }, env)
  }
  return { ...state, run, preview, apply, download }
}

const lead = (id: number) =>
  ['s' + id, 'Sao ' + id, 'company', 'member', '', '', '', 'Gọi lại', 'Hội chợ', '2030-06-19'].join(',')

test('a full lead batch starts each journey once and preserves customer references across conversion', async () => {
  const { env, run, preview, apply, member } = await workspace()
  const rows = Array.from({ length: 25 }, (_, i) => lead(i))
  const job = await preview(rows)
  assert.equal(job.create, 25)
  assert.equal((await run('crm_overview', {})).total, 0)
  assert.equal((await apply(job)).created, 25)
  assert.equal((await apply(job)).skipped, 25)
  const mixed = await preview([rows[0], lead(25)])
  assert.equal(mixed.skipped, 1)
  assert.deepEqual(mixed.skipped_rows, [2])
  assert.equal((await apply(mixed)).created, 1)
  const report = await run('crm_overview', { source: 'Hội chợ', stage: 'new' }, member)
  assert.equal(report.conversion.leads, 26)
  assert.equal(await env.DB.prepare('SELECT COUNT(*) n FROM crm_history').first('n'), 26)
  const record = report.items.find((r: { name: string }) => r.name === 'Sao 0')
  assert.equal(record.next_step, 'Gọi lại')
  assert.equal(record.next_on, '2030-06-19')
  await run('crm_update', { customer_ref: record.ref, stage: 'customer', expected_version: record.version })
  assert.equal((await run('crm_overview', {})).conversion.converted, 1)
  assert.equal((await run('exports_create', { kind: 'leads' })).row_count, 25)
  assert.equal((await preview([rows[0]])).skipped, 1)
  const conflict = await preview(['s0,Sao 0,company,member,,,,Gọi lại'], 'customers')
  assert.equal(conflict.errors[0].code, 'SOURCE_CONFLICT')
  await run('teams_create', { name: 'Studio' })
  await apply(await preview(['p1,Launch,Studio,@s0,'], 'projects'))
  assert.equal(await env.DB.prepare('SELECT customer_id FROM projects').first('customer_id'), record.ref)
})

test('lead preview rejects invalid rows and rechecks the owner and both feature switches at apply', async () => {
  const { env, run, preview, apply, member } = await workspace()
  const invalid = await preview([lead(1).replace('2030-06-19', '2030-02-30'), lead(2).replace('member', 'other')])
  assert.equal(invalid.valid, false)
  assert.deepEqual(invalid.errors, [
    { row: 2, code: 'INVALID_VALUE' },
    { row: 3, code: 'NOT_FOUND' },
  ])
  const job = await preview([lead(1)])
  for (const feature of ['crm', 'customers']) {
    await run('features_set', { feature, enabled: false })
    await assert.rejects(apply(job), { code: 'FEATURE_DISABLED' })
    await assert.rejects(run('exports_create', { kind: 'leads' }), { code: 'FEATURE_DISABLED' })
    await run('features_set', { feature, enabled: true })
  }
  await run('members_deactivate', { member_ref: member.userId })
  await assert.rejects(apply(job), { code: 'STALE_PREVIEW' })
  assert.equal(await env.DB.prepare('SELECT COUNT(*) n FROM customers').first('n'), 0)
})

test('an owner deactivated after row resolution rolls back even the other leads and source keys', async () => {
  const { env, owner, member, run, preview } = await workspace()
  const rows = [lead(1), lead(2).replace('member', 'owner')]
  const { job_ref } = await preview(rows)
  const { header } = await run('imports_template', { kind: 'leads' })
  const csv = [header, ...rows].join('\n')
  const batch = await prepareBatch(env, owner, 'events', 'leads', csv, job_ref, new Date().toISOString())
  assert.equal(batch.create, 2)
  await run('members_deactivate', { member_ref: member.userId })
  await assert.rejects(mutate(env, owner, batch.statements, 'csv_job', job_ref, 'imports_apply'), {
    code: 'VERSION_CONFLICT',
  })
  for (const table of ['customers', 'import_rows', 'crm_profiles', 'crm_history']) {
    assert.equal(await env.DB.prepare('SELECT COUNT(*) n FROM ' + table).first('n'), 0)
  }
})

test('private lead exports recheck tenant, current lifecycle, customer ACL and CRM availability', async () => {
  const { env, run, preview, apply, download, other, member } = await workspace()
  await apply(await preview([lead(1)]))
  await run('leads_create', { name: 'Other workspace' }, other)
  await assert.rejects(run('exports_create', { kind: 'leads' }, member), { code: 'FORBIDDEN' })
  const { download_path, row_count } = await run('exports_create', { kind: 'leads' })
  assert.equal(row_count, 1)
  assert.equal((await download(download_path, other)).status, 404)
  const csv = await (await download(download_path)).text()
  assert.match(csv, /"Gọi lại","events","s1","new","Hội chợ","2030-06-19"/)
  await run('features_set', { feature: 'crm', enabled: false })
  assert.equal((await download(download_path)).status, 403)
  await run('features_set', { feature: 'crm', enabled: true })
  await env.DB.exec(
    "INSERT INTO acl_entries SELECT org_id,'customer',id,'user','owner','deny' FROM customers WHERE org_id='first'",
  )
  assert.equal((await download(download_path)).status, 409)
  assert.equal((await run('exports_create', { kind: 'leads' })).row_count, 0)
})

test('A conversion between export pages changes the revision even when the next page is now empty', async () => {
  const { env, run, other } = await workspace()
  await env.DB.exec(`
    WITH RECURSIVE ids(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM ids WHERE n<501)
    INSERT INTO customers(org_id,id,name,owner_id) SELECT 'first',printf('c%03d',n),'Lead '||n,'owner' FROM ids;
    INSERT INTO crm_profiles(org_id,customer_id,stage,source) SELECT org_id,id,'new','sheet' FROM customers;
  `)
  const first = await run('exports_create', { kind: 'leads' })
  assert.equal(first.next_offset, 500)
  assert.ok(first.revision)
  await run('leads_create', { name: 'Different business' }, other)
  const more = { kind: 'leads', offset: first.next_offset }
  const second = await run('exports_create', more)
  assert.equal(second.row_count, 1)
  assert.equal(first.revision, second.revision)
  await run('crm_update', { customer_ref: 'c001', stage: 'customer', expected_version: 1 })
  const changed = await run('exports_create', more)
  assert.equal(changed.row_count, 0)
  assert.notEqual(changed.revision, first.revision)
})

test('A team denial changes the private export revision when the requester joins or the team is archived', async () => {
  const { run } = await workspace()
  const group = await run('teams_create', { name: 'Review' })
  const lead = await run('leads_create', { name: 'Private review' })
  await run('access_grant', {
    kind: 'customer',
    ref: lead.ref,
    subject_type: 'team',
    subject_ref: group.ref,
    effect: 'deny',
    expected_version: 1,
  })
  const visible = await run('exports_create', { kind: 'leads' })
  assert.equal(visible.row_count, 1)
  await run('teams_set_member', { team_ref: group.ref, member_ref: 'owner' })
  const hidden = await run('exports_create', { kind: 'leads' })
  assert.equal(hidden.row_count, 0)
  assert.notEqual(visible.revision, hidden.revision)
  await run('teams_archive', { team_ref: group.ref })
  const restored = await run('exports_create', { kind: 'leads' })
  assert.equal(restored.row_count, 1)
  assert.notEqual(restored.revision, hidden.revision)
})
