import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { database, bucket } from '../src/local/storage.js'
import type { Actor, Env } from '../src/shared.js'
export async function setup() {
  const folder = mkdtempSync(join(tmpdir(), 'topbxb-'))
  process.once('exit', () => rmSync(folder, { recursive: true, force: true }))
  const env: Env = {
    DB: database(),
    FILES: bucket(folder),
    AUTH_SECRET: crypto.randomUUID() + crypto.randomUUID(),
    PUBLIC_URL: 'http://localhost:8787',
  }
  async function add(orgId: string, userId: string, role: Actor['role']): Promise<Actor> {
    const email = userId + '@example.com'
    await env.DB.batch([
      env.DB.prepare('INSERT OR IGNORE INTO organizations VALUES(?,?)').bind(orgId, orgId),
      env.DB.prepare('INSERT INTO users(id,name,email) VALUES(?,?,?)').bind(userId, userId, email),
      env.DB.prepare('INSERT INTO memberships(org_id,user_id,role) VALUES(?,?,?)').bind(orgId, userId, role),
    ])
    return {
      orgId,
      userId,
      email,
      role,
      locale: 'vi',
      scopes: ['work:read', 'work:write', 'org:admin', 'events:read'],
    }
  }
  return {
    env,
    owner: await add('first', 'owner', 'owner'),
    member: await add('first', 'member', 'member'),
    other: await add('second', 'other', 'owner'),
  }
}
