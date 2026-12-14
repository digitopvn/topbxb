CREATE TABLE export_tasks (
 id TEXT PRIMARY KEY,org_id TEXT NOT NULL,user_id TEXT NOT NULL,grant_id TEXT NOT NULL,
 grant_kind TEXT NOT NULL CHECK(grant_kind IN ('api','oauth')),
 kind TEXT NOT NULL,row_offset INTEGER NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('working','running','completed','failed','cancelled')),
 created_at TEXT NOT NULL,updated_at TEXT NOT NULL,expires_at TEXT NOT NULL,
 result TEXT,request_key TEXT,
 FOREIGN KEY(org_id,user_id) REFERENCES memberships(org_id,user_id),
 UNIQUE(org_id,user_id,grant_id,request_key)
);
CREATE INDEX task_queue ON export_tasks(state,created_at);
