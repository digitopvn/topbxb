import { z } from 'zod'
import { assertAdmin, type Tool } from './shared.js'
export function manage(feature: string, description: string, input: z.ZodRawShape, run: Tool['run']): Tool {
  return {
    feature,
    description,
    input: z.strictObject(input),
    write: true,
    scope: 'org:admin',
    async run(e, a, p) {
      assertAdmin(a)
      return run(e, a, p)
    },
  }
}
