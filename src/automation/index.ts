import { Hono } from "hono";
import type { Actor, Env, Tool } from "../shared.js";
import { destinationTools } from "./destination-tools.js";
import { privateReminderTools } from "./private-routes.js";
import { scheduleTools } from "./schedules.js";
import { groupReminderTools } from "./group-tools.js";
import { fileTools } from "./files.js";
import { fileRoutes } from "./file-routes.js";
import { csvRoutes, csvTools } from "./csv.js";
import { runScheduled as privateReminders } from "./scheduler.js";
import { runGroupReminders } from "./group-scheduler.js";

// Private and group reminders are independent. One failing must not starve the other.
export async function runScheduled(env: Env, at?: Date) {
  const results = await Promise.allSettled([
    privateReminders(env, at),
    runGroupReminders(env, at ?? new Date()),
  ]);
  const failed = results.find((r) => r.status === "rejected");
  if (failed) throw failed.reason;
}

export const automationTools: Record<string, Tool> = {
  ...scheduleTools,
  ...privateReminderTools,
  ...destinationTools,
  ...groupReminderTools,
  ...fileTools,
  ...csvTools,
};
export const automationRoutes = new Hono<{
  Bindings: Env;
  Variables: { actor: Actor };
}>()
  .route("/", fileRoutes)
  .route("/", csvRoutes);
