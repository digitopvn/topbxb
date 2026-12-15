import assert from 'node:assert/strict'
import { test } from 'node:test'
import { invoke } from '../src/catalog.js'
import { setup } from './fixtures.js'

test('names without accents only expose shared teams and bulk handoff is all or nothing on denied tasks', async () => {
  const { env, member, owner } = await setup()
  await env.DB.exec(`
    UPDATE users SET name='Dũng' WHERE id='member';
    INSERT INTO users(id,name,email) VALUES('lead','Dũng','lead@example.test');
    INSERT INTO memberships(org_id,user_id,role) VALUES('first','lead','lead');
    INSERT INTO teams(id,org_id,name) VALUES('stage','first','Gala'),('secret','first','Editorial');
    INSERT INTO team_members VALUES('first','stage','member'),('first','stage','lead'),('first','secret','lead');
    INSERT INTO projects(id,org_id,name,team_id) VALUES('p','first','Workshop','stage');
    INSERT INTO tasks(id,org_id,project_id,title,assignee_id)
      VALUES('a','first','p','Set up','member'),('b','first','p','Host','member');
    INSERT INTO acl_entries VALUES('first','task','b','user','lead','deny');
  `)
  const list = await invoke(env, member, 'members_find', { q: 'dung' })
  assert.equal(list.items.length, 2)
  assert.equal(JSON.stringify(list).includes('Editorial'), false)
  assert.deepEqual(list.items[0].teams, ['Gala'])
  const byTeam = await invoke(env, owner, 'members_find', { q: 'DUNG', team_ref: 'Editorial' })
  assert.deepEqual(
    byTeam.items.map((m: any) => m.ref),
    ['lead'],
  )
  const handoff = () => invoke(env, owner, 'members_reassign', { member_ref: 'member', to_ref: 'lead' })
  await assert.rejects(handoff(), { code: 'FORBIDDEN' })
  assert.equal((await invoke(env, member, 'my_day', {})).items.length, 2)
  await env.DB.exec("DELETE FROM acl_entries WHERE subject_id='lead'")
  await env.DB.exec(`INSERT INTO acl_entries VALUES('first','task','a','user','owner','deny');
    INSERT INTO customers(id,org_id,name,owner_id,archived) VALUES('previous','first','Closed','member',1),
      ('live','first','Active','member',0);`)
  await assert.rejects(handoff(), { code: 'FORBIDDEN' })
  await env.DB.exec("DELETE FROM acl_entries WHERE subject_id='owner'")
  await assert.rejects(invoke(env, owner, 'members_deactivate', { member_ref: 'member' }), {
    code: 'HANDOFF_REQUIRED',
  })
  await handoff()
  const assigned = await env.DB.prepare('SELECT id,owner_id FROM customers ORDER BY id').all()
  assert.deepEqual(
    assigned.results.map((r) => r.owner_id),
    ['lead', 'member'],
  )
  assert.equal((await invoke(env, member, 'my_day', {})).items.length, 0)
  const work = await invoke(env, owner, 'reports_render', { view: 'standup', member_ref: 'lead' })
  assert.equal(work.open_total, 2)
  assert.equal(work.needs_reassignment, 0)
})
