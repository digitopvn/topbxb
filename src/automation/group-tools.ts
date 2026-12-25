import { z } from "zod";
import {
  AppError,
  mutate,
  type Actor,
  type Env,
  type Tool,
} from "../shared.js";
import { getVisibleEntity } from "../work/access.js";
import { admin } from "./common.js";
import { groupDigest, type Locale } from "./group-digest.js";
import { groupRoutes } from "./group-routes.js";
import type { GroupBinding } from "./group-scheduler.js";

const group = z.string().trim().min(1).max(80);
const projectRefs = z.array(z.string().trim().min(1).max(200)).min(1).max(10);
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const read = { scope: "org:admin", feature: "schedules" };
const write = { ...read, write: true };

function notConfigured(actor: Actor) {
  return new AppError(
    "GROUP_NOT_CONFIGURED",
    actor.locale === "vi"
      ? "Nhóm này chưa được cấu hình. Người vận hành cần thêm nhóm đã xác minh vào DEWEE_GROUPS."
      : "This group is not configured. The operator must add the verified group to DEWEE_GROUPS.",
    409,
  );
}

async function projects(env: Env, actor: Actor, refs: string[]) {
  const found = new Map<string, string>();
  for (const ref of refs) {
    const row = await getVisibleEntity(env, actor, "project", ref);
    found.set(row.id, row.name);
  }
  return found;
}

function binding(env: Env, orgId: string, name: string) {
  return env.DB.prepare(
    "SELECT * FROM group_reminders WHERE org_id=? AND name=?",
  )
    .bind(orgId, name)
    .first<GroupBinding>();
}

export const groupReminderTools: Record<string, Tool> = {
  group_reminders_list: {
    ...read,
    description:
      "Show the Zalo groups and Discord channels this company can remind, which projects each may see, and the latest attempt.",
    input: z.strictObject({}),
    async run(env, actor) {
      admin(actor);
      const routes = await groupRoutes(env, actor.orgId);
      const { results: rows } = await env.DB.prepare(
        "SELECT * FROM group_reminders WHERE org_id=?",
      )
        .bind(actor.orgId)
        .all<GroupBinding>();
      const { results: names } = await env.DB.prepare(
        "SELECT id,name FROM projects WHERE org_id=?",
      )
        .bind(actor.orgId)
        .all<{ id: string; name: string }>();
      const items = [];
      for (const name of new Set([
        ...routes.keys(),
        ...rows.map((r) => r.name),
      ])) {
        const row = rows.find((r) => r.name === name);
        const last = await env.DB.prepare(
          "SELECT local_date,status FROM group_reminder_sends WHERE org_id=? AND name=? ORDER BY local_date DESC LIMIT 1",
        )
          .bind(actor.orgId, name)
          .first();
        items.push({
          group: name,
          configured: routes.has(name),
          // A changed chat stays silent until an admin approves it again.
          active: !!row && routes.get(name)?.digest === row.binding_digest,
          ...(row
            ? {
                projects: (JSON.parse(row.projects) as string[]).map(
                  (id) => names.find((p) => p.id === id)?.name,
                ),
                brief_at: row.brief_at,
                timezone: row.timezone,
                weekends: !!row.weekends,
                locale: row.locale,
              }
            : {}),
          last,
        });
      }
      return { items };
    },
  },
  group_reminders_preview: {
    ...read,
    description:
      "Show privately the exact digest a group would receive for these projects, or for its saved projects. Nothing is sent. Check it with the person before group_reminders_set.",
    input: z.strictObject({
      group: group.optional(),
      project_refs: projectRefs.optional(),
      timezone: z.string().max(64).optional(),
      locale: z.enum(["vi", "en"]).optional(),
    }),
    async run(env, actor, a) {
      admin(actor);
      const row = a.group ? await binding(env, actor.orgId, a.group) : null;
      let ids: string[];
      if (a.project_refs)
        ids = [...(await projects(env, actor, a.project_refs)).keys()];
      else if (row) ids = JSON.parse(row.projects) as string[];
      else
        throw new AppError(
          "INVALID_INPUT",
          "Name the projects or a saved group.",
        );
      const zone = checkZone(a.timezone ?? row?.timezone ?? "Asia/Ho_Chi_Minh");
      const locale: Locale = a.locale ?? row?.locale ?? actor.locale;
      return groupDigest(env, actor.orgId, ids, zone, locale, new Date());
    },
  },
  group_reminders_set: {
    ...write,
    description:
      "Let one configured group see these projects and receive a daily digest of their open work and deadlines. Everyone in the chat can read it. Preview first and get the person’s explicit yes. Replaces the group’s earlier settings.",
    input: z.strictObject({
      group,
      project_refs: projectRefs,
      brief_at: time.default("08:30"),
      timezone: z.string().max(64).default("Asia/Ho_Chi_Minh"),
      weekends: z.boolean().default(false),
      locale: z.enum(["vi", "en"]).default("vi"),
    }),
    async run(env, actor, a) {
      admin(actor);
      const zone = checkZone(a.timezone);
      const route = (await groupRoutes(env, actor.orgId)).get(a.group);
      if (!route) throw notConfigured(actor);
      const found = await projects(env, actor, a.project_refs);
      await mutate(
        env,
        actor,
        [
          env.DB.prepare(
            `INSERT INTO group_reminders
              (org_id,name,projects,timezone,brief_at,weekends,locale,binding_digest,approved_by,updated_at)
             VALUES(?,?,?,?,?,?,?,?,?,?)
             ON CONFLICT(org_id,name) DO UPDATE SET projects=excluded.projects,timezone=excluded.timezone,
              brief_at=excluded.brief_at,weekends=excluded.weekends,locale=excluded.locale,
              binding_digest=excluded.binding_digest,approved_by=excluded.approved_by,updated_at=excluded.updated_at`,
          ).bind(
            actor.orgId,
            a.group,
            JSON.stringify([...found.keys()]),
            zone,
            a.brief_at,
            Number(a.weekends),
            a.locale,
            route.digest,
            actor.userId,
            new Date().toISOString(),
          ),
        ],
        "group_reminder",
        a.group,
        "group_reminders_set",
      );
      return {
        group: a.group,
        projects: [...found.values()],
        brief_at: a.brief_at,
        timezone: zone,
        weekends: a.weekends,
        locale: a.locale,
      };
    },
  },
  group_reminders_remove: {
    ...write,
    description:
      "Stop reminding one group and withdraw its access to the projects.",
    input: z.strictObject({ group }),
    async run(env, actor, a) {
      admin(actor);
      await mutate(
        env,
        actor,
        [
          env.DB.prepare(
            "DELETE FROM group_reminders WHERE org_id=? AND name=?",
          ).bind(actor.orgId, a.group),
        ],
        "group_reminder",
        a.group,
        "group_reminders_remove",
        -1,
      );
      return { group: a.group, active: false };
    },
  },
};

function checkZone(timeZone: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone });
  } catch {
    throw new AppError("INVALID_TIMEZONE", "Choose an IANA time zone.");
  }
  return timeZone;
}
