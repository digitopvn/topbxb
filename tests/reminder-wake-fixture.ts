import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import type { TestContext } from 'node:test'
import { app } from '../src/app.js'
import { runScheduled } from '../src/automation/index.js'
import { invoke } from '../src/catalog.js'
import { digest, type Env } from '../src/shared.js'
import { setup } from './fixtures.js'
import { personalMcp, privateReceiver } from './private-reminder-gateway.js'

export const dueEvent = 'reminder.due'

function reminderClient(env: Env, token: string) {
  async function request(method: string, params: Record<string, unknown> = {}) {
    const version = '2026-07-28'
    return app.request(
      env.PUBLIC_URL + '/mcp/reminders',
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + token,
          Accept: 'application/json, text/event-stream',
          'Content-Type': 'application/json',
          'MCP-Protocol-Version': version,
          'Mcp-Method': method,
          ...(params.name ? { 'Mcp-Name': String(params.name) } : {}),
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method,
          params: {
            ...params,
            _meta: {
              'io.modelcontextprotocol/protocolVersion': version,
              'io.modelcontextprotocol/clientCapabilities': {
                extensions: { 'io.modelcontextprotocol/events': {} },
              },
            },
          },
        }),
      },
      env,
    )
  }
  async function rpc(method: string, params: Record<string, unknown> = {}) {
    const response = await request(method, params)
    const body = await response.text()
    assert.equal(response.status, 200)
    assert.ok(!body.includes(token), 'MCP responses must not include the connection credential')
    const data = JSON.parse(body.startsWith('{') ? body : body.split('data: ')[1])
    assert.ok(data.result, JSON.stringify(data.error ?? {}).slice(0, 250))
    return data.result
  }
  async function call(name: string, args: Record<string, unknown>) {
    const result = await rpc('tools/call', { name, arguments: args })
    return result.structuredContent ?? result
  }
  return {
    request,
    rpc,
    call,
    poll: (cursor: string | null) => rpc('events/poll', { name: dueEvent, cursor }),
    check: (reminder_id: string) => call('reminder_check', { reminder_id }),
    notify: (reminder_id: string, revision: string, action = 'progress') =>
      call('reminder_notify', { reminder_id, revision, action }),
  }
}

export async function wakeWorkspace(t: TestContext) {
  const { env, owner, member, other } = await setup()
  const gateway = await privateReceiver(t, env)
  const connect = await personalMcp(env, member)
  const email: string[] = []
  env.EMAIL_TRANSPORT = async (_, __, body) => {
    email.push(body)
  }
  const now = new Date()
  // A fixed offset keeps the real MCP-side clock inside working hours on any host.
  const offset = now.getUTCHours() - 12
  const timezone = offset > 0 ? `Etc/GMT+${offset}` : `Etc/GMT${offset}`
  const due_at = new Date(now.getTime() - 600_000).toISOString()
  await env.DB.exec(`
    INSERT INTO memberships VALUES('second','member','member',1);
    INSERT INTO teams(id,org_id,name) VALUES('crew-a','first','Crew A'),('crew-b','second','Crew B');
    INSERT INTO team_members VALUES('first','crew-a','member'),('first','crew-a','owner'),('second','crew-b','member');
    INSERT INTO projects(id,org_id,name,team_id)
      VALUES('project-a','first','Campaign A','crew-a'),('project-b','second','Campaign B','crew-b');
  `)
  async function arm(org = 'first') {
    const actor = { ...member, orgId: org }
    const { token, route } = gateway.offer()
    const linked = await connect(token, {}, 'vi', org)
    assert.equal(linked.structuredContent.state, 'pending')
    route.state = 'active'
    const schedule = await invoke(env, actor, 'schedules_set', {
      private_channel: 'discord',
      timezone,
      quiet_end: '00:00',
      brief_at: '22:00',
      quiet_start: '23:59',
      weekends: true,
    })
    assert.equal(schedule.destination.effective, 'discord')
    const credential = 'tbw_' + randomBytes(32).toString('hex')
    await env.DB.prepare(
      'INSERT INTO reminder_wake_connections(key_hash,route_ref,created_at,armed_at) VALUES (?,?,?,?)',
    )
      .bind(await digest(credential), route.ref, now.toISOString(), now.toISOString())
      .run()
    return { ...reminderClient(env, credential), route, reconnect: () => connect(token, {}, 'vi', org) }
  }
  async function task(title: string, org = 'first') {
    const leader = org === 'first' ? owner : other
    return invoke(env, leader, 'tasks_create', {
      project_ref: org === 'first' ? 'project-a' : 'project-b',
      title,
      description: 'Unrelated confidential task details',
      assignee_ref: 'member',
      due_at,
    })
  }
  const tick = (minutes = 0) => runScheduled(env, new Date(now.getTime() + minutes * 60_000))
  const personal = async (name: string, args: object, org = 'first') =>
    (await connect(undefined, args, 'vi', org, name)).structuredContent
  return { env, owner, member, email, arm, task, tick, personal, ...gateway }
}
