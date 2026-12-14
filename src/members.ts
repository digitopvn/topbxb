import type { Env } from './shared.js'

// Called only from a hosted session with a verified address. Membership is invite-only.
export async function acceptInvites(env: Env, email: string, name: string): Promise<void> {
  const db = env.DB
  const at = new Date().toISOString()
  const owner = !!env.OWNER_EMAIL && env.OWNER_EMAIL.trim().toLowerCase() === email.toLowerCase()
  const user = await db.prepare('SELECT id FROM users WHERE email=?').bind(email).first<{ id: string }>()
  const invite = await db.prepare('SELECT 1 FROM invites WHERE email=? AND expires_at>?').bind(email, at).first()
  if (!invite && (!owner || user)) return
  const id = user?.id ?? crypto.randomUUID()
  const statements = [
    db.prepare('INSERT OR IGNORE INTO users(id,email,name) VALUES(?,?,?)').bind(id, email, name.slice(0, 100)),
  ]
  if (owner && !user) {
    // The stable bootstrap ID makes two concurrent sign-ins converge.
    statements.push(
      db.prepare("INSERT OR IGNORE INTO organizations VALUES('home','DigiTop')"),
      db
        .prepare(
          "INSERT OR IGNORE INTO memberships(org_id,user_id,role) SELECT 'home',id,'owner' FROM users WHERE email=?",
        )
        .bind(email),
    )
  }
  if (invite) {
    statements.push(
      db
        .prepare(
          `INSERT INTO memberships(org_id,user_id,role)
  SELECT i.org_id,u.id,i.role FROM invites i JOIN users u ON u.email=i.email
  WHERE i.email=? AND i.expires_at>?
  ON CONFLICT(org_id,user_id) DO UPDATE SET role=excluded.role,active=1 WHERE memberships.active=0`,
        )
        .bind(email, at),
      db.prepare('DELETE FROM invites WHERE email=? AND expires_at>?').bind(email, at),
    )
  }
  await db.batch(statements)
}
