-- The audience of a shared chat gets its own grant: an owner or admin binds one
-- operator-verified group to named projects. No member's permission is borrowed.
CREATE TABLE group_reminders (
  org_id TEXT NOT NULL REFERENCES organizations(id),
  name TEXT NOT NULL,
  projects TEXT NOT NULL CHECK(json_valid(projects)),
  timezone TEXT NOT NULL,
  brief_at TEXT NOT NULL,
  weekends INTEGER NOT NULL DEFAULT 0 CHECK(weekends IN (0,1)),
  locale TEXT NOT NULL DEFAULT 'vi' CHECK(locale IN ('vi','en')),
  binding_digest TEXT NOT NULL,
  approved_by TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY(org_id,name)
);
-- One row per group and local day keeps a digest from being sent twice.
CREATE TABLE group_reminder_sends (
  org_id TEXT NOT NULL,
  name TEXT NOT NULL,
  local_date TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('sending','accepted','unknown','retry','failed','empty')),
  attempts INTEGER NOT NULL DEFAULT 1,
  receipt TEXT,
  retry_at TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(org_id,name,local_date)
);
