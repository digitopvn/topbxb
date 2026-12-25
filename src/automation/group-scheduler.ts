import { z } from "zod";
import { type Env, isEnabled } from "../shared.js";
import { groupDigest, localTime, type Locale } from "./group-digest.js";
import { type GroupRoute, groupRoutes } from "./group-routes.js";

export interface GroupBinding {
  org_id: string;
  name: string;
  projects: string;
  timezone: string;
  brief_at: string;
  weekends: number;
  locale: Locale;
  binding_digest: string;
}

// A digest that missed its morning is stale. Skip it instead of posting at night.
const windowMinutes = 240;
const minutes = (clock: string) =>
  Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));

async function send(route: GroupRoute, key: string, content: string) {
  try {
    const response = await fetch(route.url, {
      method: "POST",
      // Handle 3xx as failure without forwarding credentials.
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
      headers: {
        Authorization: "Bearer " + route.token,
        "Idempotency-Key": key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        channel_name: route.channel,
        chat_id: route.chatId,
        peer_kind: "group",
        content,
      }),
    });
    if (
      response.status === 429 ||
      (response.status === 503 &&
        response.headers.get("Dewee-Delivery-State") === "not-attempted")
    )
      return { status: "retry" as const };
    if (response.ok) {
      const receipt = z
        .object({
          status: z.literal("sent"),
          call_id: z.uuid(),
          chat_id: z.literal(route.chatId),
          channel_name: z.literal(route.channel),
        })
        .parse(await response.json());
      return { status: "accepted" as const, receipt: receipt.call_id };
    }
    if ([400, 401, 403, 404, 415, 501].includes(response.status))
      return { status: "failed" as const };
  } catch {
    // The gateway may have posted it. Never send the same day twice.
  }
  return { status: "unknown" as const };
}

async function deliver(env: Env, binding: GroupBinding, now: Date) {
  const { org_id: orgId, name } = binding;
  const { day, clock, weekend } = localTime(now, binding.timezone);
  const late = minutes(clock) - minutes(binding.brief_at);
  if (late < 0 || late >= windowMinutes || (weekend && !binding.weekends))
    return;
  const route = (await groupRoutes(env, orgId)).get(name);
  if (route?.digest !== binding.binding_digest) return;
  for (const feature of ["schedules", "projects", "tasks"])
    if (!(await isEnabled(env, orgId, feature))) return;
  const stamp = now.toISOString();
  const reserved = await env.DB.prepare(
    `INSERT INTO group_reminder_sends(org_id,name,local_date,status,updated_at) VALUES(?,?,?,'sending',?)
     ON CONFLICT(org_id,name,local_date) DO UPDATE SET status='sending',attempts=attempts+1,updated_at=excluded.updated_at
     WHERE status='retry' AND retry_at<=?
     RETURNING attempts`,
  )
    .bind(orgId, name, day, stamp, stamp)
    .first<{ attempts: number }>();
  if (!reserved) return;
  const digest = await groupDigest(
    env,
    orgId,
    JSON.parse(binding.projects) as string[],
    binding.timezone,
    binding.locale,
    now,
  );
  // Removing or changing the grant while composing stops this send.
  const current = await env.DB.prepare(
    "SELECT 1 FROM group_reminders WHERE org_id=? AND name=? AND projects=? AND binding_digest=?",
  )
    .bind(orgId, name, binding.projects, binding.binding_digest)
    .first();
  const result: { status: string; receipt?: string } = !current
    ? { status: "failed" }
    : !digest.open
      ? { status: "empty" }
      : await send(
          route,
          ["group", orgId, day, route.digest.slice(0, 16)].join(":"),
          digest.text,
        );
  const status =
    result.status === "retry" && reserved.attempts >= 3
      ? "failed"
      : result.status;
  await env.DB.prepare(
    `UPDATE group_reminder_sends SET status=?,receipt=?,retry_at=?,updated_at=?
     WHERE org_id=? AND name=? AND local_date=? AND status='sending'`,
  )
    .bind(
      status,
      result.receipt ?? null,
      new Date(now.getTime() + reserved.attempts * 5 * 60000).toISOString(),
      stamp,
      orgId,
      name,
      day,
    )
    .run();
}

export async function runGroupReminders(env: Env, now: Date) {
  // A crash after dispatch cannot safely be replayed.
  await env.DB.prepare(
    "UPDATE group_reminder_sends SET status='unknown' WHERE status='sending' AND updated_at<?",
  )
    .bind(new Date(now.getTime() - 600000).toISOString())
    .run();
  const { results } = await env.DB.prepare(
    "SELECT * FROM group_reminders",
  ).all<GroupBinding>();
  for (const binding of results) await deliver(env, binding, now);
}
