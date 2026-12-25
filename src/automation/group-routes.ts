import { z } from "zod";
import type { Env } from "../shared.js";
import { sha256 } from "./common.js";

const route = z.strictObject({
  url: z.url({ protocol: /^https$/ }),
  token: z.string().regex(/\S/),
  channel: z.string().regex(/\S/),
  chatId: z.string().regex(/\S/),
  kind: z.literal("group"),
});
export type GroupRoute = z.infer<typeof route> & { digest: string };

// Only the deployment secret can name a chat. The operator verifies that it is
// the intended group; tool arguments carry just the name.
export async function groupRoutes(env: Env, orgId: string) {
  const routes = new Map<string, GroupRoute>();
  let entries: unknown;
  try {
    entries = JSON.parse(env.DEWEE_GROUPS ?? "{}")[orgId];
  } catch {
    return routes;
  }
  if (!entries || typeof entries !== "object") return routes;
  for (const [name, value] of Object.entries(entries)) {
    const parsed = route.safeParse(value);
    if (!parsed.success || !name.trim() || name.length > 80) continue;
    const target = parsed.data;
    const url = new URL(target.url);
    if (
      url.pathname !== "/v1/webhooks/message" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    )
      continue;
    // A changed chat or gateway needs a new approval from the company.
    const digest = await sha256(
      JSON.stringify([orgId, name, target.url, target.channel, target.chatId]),
    );
    routes.set(name, { ...target, digest });
  }
  return routes;
}
