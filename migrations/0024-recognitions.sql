-- A thank-you for a colleague's work, recorded by a person or their agent. Task history
-- stays in contributions; this is what someone chose to point out. Withdrawn rows are kept.
CREATE TABLE recognitions (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL, project_id TEXT NOT NULL, task_id TEXT,
  user_id TEXT NOT NULL, recorded_by TEXT NOT NULL, note TEXT NOT NULL, source TEXT,
  created_at TEXT NOT NULL, withdrawn_at TEXT, withdrawn_by TEXT,
  FOREIGN KEY(org_id,project_id) REFERENCES projects(org_id,id),
  FOREIGN KEY(org_id,project_id,task_id) REFERENCES tasks(org_id,project_id,id),
  FOREIGN KEY(org_id,user_id) REFERENCES memberships(org_id,user_id),
  FOREIGN KEY(org_id,recorded_by) REFERENCES memberships(org_id,user_id)
);
CREATE INDEX recognitions_by_time ON recognitions(org_id,created_at);
-- One chat message recognizes one person once, even when two agents both read it.
CREATE UNIQUE INDEX recognitions_by_source ON recognitions(org_id,user_id,source)
  WHERE source IS NOT NULL AND withdrawn_at IS NULL;
