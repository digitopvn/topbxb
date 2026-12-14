import { AppError, digest, type Actor, type Env, type Tool } from './shared.js'

export async function execute(
  env: Env,
  actor: Actor,
  name: string,
  t: Tool,
  input: Record<string, unknown>,
  key?: unknown,
) {
  const a = { ...actor, feature: t.feature }
  if (!t.write || key === undefined) return t.run(env, a, input)
  if (typeof key !== 'string' || !key.trim() || key.length > 160)
    throw new AppError('INVALID_KEY', 'Use a short request key.')
  const cmd = { name, key: await digest(key), hash: await digest(JSON.stringify(input)) }
  const keys = [a.orgId, a.userId, name, cmd.key]
  const condition = ' WHERE org_id=? AND user_id=? AND action=? AND key_hash=?'
  const lookup = async () =>
    env.DB.prepare('SELECT digest,done,entity,ref,receipt FROM commands' + condition)
      .bind(...keys)
      .first<{ digest: string; done: number; entity: string; ref: string; receipt: string | null }>()
  function replay(prior: NonNullable<Awaited<ReturnType<typeof lookup>>>) {
    if (prior.digest !== cmd.hash)
      throw new AppError('IDEMPOTENCY_CONFLICT', 'Choose a new key for a different operation.', 409)
    if (!prior.done)
      throw new AppError('DELIVERY_UNKNOWN', 'Invitation recorded. Verify delivery before resending.', 409)
    return { ...(prior.receipt ? JSON.parse(prior.receipt) : { ref: prior.ref }), replayed: true, applied: true }
  }
  const prior = await lookup()
  if (prior) return replay(prior)
  let data
  try {
    // The unique command and audit entry are part of the same commit as the domain changes.
    data = await t.run(env, { ...a, command: cmd }, input)
  } catch (e) {
    const repeated = await lookup()
    if (repeated && name !== 'members_invite') return replay(repeated)
    throw e
  }
  // Retain only stable pointers. Names, payloads and old private results are never replayed.
  const receipt = Object.fromEntries(
    Object.entries(data).filter(([field]) =>
      ['ref', 'version', 'job_ref', 'file_ref', 'sent', 'expires_at', 'digest', 'valid'].includes(field),
    ),
  )
  await env.DB.prepare('UPDATE commands SET done=1,receipt=?' + condition)
    .bind(JSON.stringify(receipt), ...keys)
    .run()
  return data
}
