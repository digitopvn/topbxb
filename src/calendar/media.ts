import { z } from 'zod'
import { AppError, type Actor, type Env } from '../shared.js'
import { local } from '../work/access.js'
import { checkFeature } from '../automation/common.js'
import { invalid } from '../work/core.js'

export const formats = z.enum(['text', 'photo', 'video', 'motion_video'])
const mime = z.enum(['image/jpeg', 'image/png', 'image/webp', 'video/mp4'])
export type Media = {
  file_ref?: string
  url?: string
  name: string
  mime: z.infer<typeof mime>
  size?: number
  sha256: string
}

const link = z
  .url({ protocol: /^https$/ })
  .max(2000)
  .refine((value) => {
    const u = URL.parse(value)
    // "https:host" parses as absolute here but as relative in the reviewer's browser.
    return /^https:\/\//i.test(value) && !!u && !u.username && !u.password && !u.hash
  }, 'Use an https:// link without credentials or a fragment')

// Extra fields are dropped so that a client can send back the items it read.
export const mediaInput = z
  .array(
    z.union([
      z.object({
        file_ref: z.uuid().describe('A ready image or video file of this project'),
      }),
      z.object({
        url: link.describe('Stable https link that stays valid until the post goes out'),
        sha256: z
          .string()
          .regex(/^[a-fA-F0-9]{64}$/)
          .describe('Digest of the exact bytes. Compute it from the file, never invent it'),
        name: z.string().trim().min(1).max(150),
        mime,
      }),
    ]),
  )
  .max(10)

// The server owns the name, type, size and digest of a stored file.
export async function attach(
  e: Env,
  a: Actor,
  projectId: string,
  items: z.infer<typeof mediaInput>,
  attached: Media[] = [],
): Promise<Media[]> {
  const out: Media[] = []
  for (const item of items) {
    if ('url' in item) {
      out.push({ ...item, sha256: item.sha256.toLowerCase() })
      continue
    }
    // A file that is already on the plan stays without a new check, so others can be removed.
    const kept = attached.find((m) => m.file_ref === item.file_ref)
    if (kept) {
      const { file_ref, name, mime, size, sha256 } = kept
      out.push({ file_ref, name, mime, size, sha256 })
      continue
    }
    await checkFeature(e, a, 'files')
    const f = await e.DB.prepare(
      `SELECT id file_ref,name,mime,size,sha256 FROM files
       WHERE org_id=? AND id=? AND status='ready' AND kind='project' AND entity_id=?`,
    )
      .bind(a.orgId, item.file_ref, projectId)
      .first<Media>()
    if (!f || !mime.safeParse(f.mime).success)
      invalid(
        a,
        'Attach a ready image or video file from this project.',
        'Chỉ gắn ảnh hoặc video đã tải lên đúng dự án này.',
      )
    out.push(f)
  }
  const keys = out.map((m) => m.file_ref ?? m.url)
  if (new Set(keys).size !== keys.length) invalid(a, 'Attach each file once.', 'Mỗi tệp chỉ gắn một lần.')
  return out
}

export function stored(value: unknown): Media[] {
  return JSON.parse((value as string) || '[]')
}

export function view(items: Media[]) {
  return items.map((m) => (m.file_ref ? { ...m, download_path: '/v1/files/' + m.file_ref + '/content' } : m))
}

// A plan leaves draft only when it holds what its format promises, and the reviewer can open it.
export async function requireMedia(e: Env, a: Actor, format: string, items: Media[]) {
  if (items.some((m) => m.file_ref)) await checkFeature(e, a, 'files')
  const fits =
    format === 'text'
      ? !items.length
      : items.some((m) => m.mime.startsWith(format === 'photo' ? 'image/' : 'video/'))
  if (!fits)
    throw new AppError(
      'INVALID_INPUT',
      format === 'text'
        ? local(a, 'Change the format before attaching files.', 'Đổi định dạng bài trước khi gắn tệp.')
        : local(
            a,
            format === 'photo' ? 'Attach a photo first.' : 'Attach a video first.',
            format === 'photo' ? 'Hãy gắn ảnh trước.' : 'Hãy gắn video trước.',
          ),
      400,
    )
}
