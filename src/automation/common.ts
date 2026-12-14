import { AppError, isEnabled, assertAdmin, digest as textDigest, type Actor, type Env } from '../shared.js'

export async function sha256(data: string | ArrayBuffer) {
  if (typeof data === 'string') return textDigest(data)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest), (x) => x.toString(16).padStart(2, '0')).join('')
}

export function admin(actor: Actor) {
  assertAdmin(actor)
  if (!actor.scopes.includes('org:admin')) {
    throw new AppError('FORBIDDEN', 'Only organization administrators can do this.', 403)
  }
}

export async function checkFeature(env: Env, actor: Actor, feature: string) {
  if (!(await isEnabled(env, actor.orgId, feature))) {
    throw new AppError('FEATURE_DISABLED', 'An administrator can enable this feature.', 403)
  }
}

export function unavailable() {
  return new AppError('NOT_FOUND', 'This item is unavailable. Check your access.', 404)
}
