import { AppError, digest, type Actor, type Env, type Tool } from './shared.js'

export async function execute(
  env: Env,
  actor: Actor,
  name: string,
  t: Tool,
  input: Record<string, unknown>,
  key?: unknown,
  receiptOnly = false,
) {
  const a = { ...actor, feature: t.feature }
  // An in-tab review can recover a lost response, but must never dispatch a command.
  const preview = { valid: true, executed: false }
  if (!t.write || key === undefined) return receiptOnly ? preview : t.run(env, a, input)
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
      throw new AppError(
        'IDEMPOTENCY_CONFLICT',
        a.locale === 'vi'
          ? 'Khóa này đã ghi nhận một yêu cầu khác. Hãy đọc lại bản ghi đó trước.'
          : 'This key already recorded a different request. Read that record first.',
        409,
      )
    if (!prior.done)
      throw new AppError('DELIVERY_UNKNOWN', 'Invitation recorded. Verify delivery before resending.', 409)
    const ref = prior.ref
    // Never replay stale confirmation codes. The original private chat can
    // recover the live state without issuing or replacing another offer.
    if (name === 'reminders_connect') {
      const text =
        a.locale === 'vi'
          ? 'Gõ “nhắc việc danh sách” trong cùng tin riêng Dewee để xem trạng thái và mã nếu còn chờ xác nhận.'
          : 'Type “reminders list” in the same Dewee direct chat to see the status and any pending confirmation code.'
      return { ref, channel: ref, replayed: true, applied: true, text }
    }
    const pointer =
      prior.entity === 'file' ? { file_ref: ref } : prior.entity === 'csv_job' ? { job_ref: ref } : { ref }
    const path =
      name === 'files_prepare_upload'
        ? { upload_path: '/v1/files/' + ref + '/content', method: 'PUT' }
        : name === 'exports_create'
          ? { download_path: '/v1/exports/' + ref + '/content' }
          : {}
    return {
      ...pointer,
      ...path,
      ...(prior.receipt ? JSON.parse(prior.receipt) : {}),
      replayed: true,
      applied: true,
    }
  }
  const prior = await lookup()
  if (prior) return replay(prior)
  if (receiptOnly) return preview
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
      [
        'ref',
        'version',
        'job_ref',
        'file_ref',
        'sent',
        'expires_at',
        'digest',
        'valid',
        'next_offset',
        'revision',
        'row_count',
      ].includes(field),
    ),
  )
  await env.DB.prepare('UPDATE commands SET done=1,receipt=?' + condition)
    .bind(JSON.stringify(receipt), ...keys)
    .run()
  return data
}
