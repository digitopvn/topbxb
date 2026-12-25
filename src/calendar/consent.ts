import { AppError, type Actor, type Env } from '../shared.js'
import { denied, local, visibility, type Row } from '../work/access.js'
import type { Media } from './media.js'

export function reviewUrl(e: Env, ref: string, version: number) {
  return new URL(
    '/app#calendar?tab=briefs&review=' + encodeURIComponent(ref) + '&version=' + version,
    e.PUBLIC_URL,
  ).href
}
export function requireReview(e: Env, a: Actor, b: Row) {
  if (!a.sessionId || a.apiKeyId || a.oauthId || a.consentId)
    throw new AppError(
      'REVIEW_REQUIRED',
      local(
        a,
        'Open the private review to confirm this version and destination.',
        'Mở trang duyệt riêng để xác nhận đúng nội dung và nơi nhận.',
      ),
      403,
      { review_url: reviewUrl(e, b.ref, b.version) },
    )
}
export async function reviewer(e: Env, a: Actor, b: Row) {
  const person = await e.DB.prepare(
    `SELECT m.user_id,m.role FROM memberships m JOIN creative_briefs b
 ON m.org_id=b.org_id AND m.user_id=b.reviewer_id
 WHERE b.org_id=? AND b.id=? AND m.active=1 AND m.role IN ('owner','admin','lead')`,
  )
    .bind(a.orgId, b.ref)
    .first<Row>()
  if (!person) denied(a)
  return visibility({ ...a, userId: person.user_id, role: person.role }, 'project', 'p', true)
}
export function handoff(b: Row) {
  return {
    provider: b.provider,
    destination: b.destination,
    content: b.body,
    format: b.format,
    media: b.media as Media[],
    scheduled_at: b.scheduled_at,
    deduplication_key: b.ref,
  }
}
