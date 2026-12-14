import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setup } from './fixtures.js'
import { mcp } from '../src/mcp.js'
import { invoke } from '../src/catalog.js'

test('Modern discovery, skills and resumable events stay within the approved company', async () => {
  const { env, owner, other, member } = await setup()
  async function rpc(method: string, p: Record<string, unknown> = {}, actor = owner) {
    const version = '2026-07-28'
    const request = new Request(env.PUBLIC_URL + '/mcp', {
      method: 'POST',
      headers: {
        'MCP-Protocol-Version': version,
        'Mcp-Method': method,
        Accept: 'application/json, text/event-stream',
        'Content-Type': 'application/json',
        ...(p.name ? { 'Mcp-Name': String(p.name) } : {}),
      },
      body: JSON.stringify({
        id: 1,
        jsonrpc: '2.0',
        method,
        params: {
          ...p,
          _meta: {
            'io.modelcontextprotocol/protocolVersion': version,
            'io.modelcontextprotocol/clientCapabilities': {
              extensions: { 'io.modelcontextprotocol/events': {}, 'io.modelcontextprotocol/skills': {} },
            },
          },
        },
      }),
    })
    const response = await mcp(request, env, actor)
    const data = (await response.json()) as any
    assert.ok(data.result, JSON.stringify(data).slice(0, 360))
    return data.result
  }
  const capability = 'io.modelcontextprotocol/events'
  assert.ok((await rpc('server/discover')).capabilities.extensions[capability])
  assert.equal((await rpc('server/discover', {}, member)).capabilities.extensions[capability], undefined)
  assert.equal((await rpc('skills/list')).skills.length, 1)
  const { name } = (await rpc('events/list')).events[0]
  const { cursor } = await rpc('events/poll', { name, cursor: null })
  await invoke(env, other, 'teams_create', { name: 'Hidden' })
  await invoke(env, owner, 'teams_create', { name: 'Visible' })
  const result = await rpc('events/poll', { name, cursor })
  assert.equal(result.events.length, 1)
  assert.equal(result.events[0].data.action, 'teams_create')
  assert.equal((await rpc('events/poll', { name, cursor: result.cursor })).events.length, 0)
  assert.equal((await rpc('events/poll', { name, cursor }, other)).truncated, true)
})
