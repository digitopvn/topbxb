-- The feature switch controls the whole organization. Personal delivery requires opt-in.
CREATE TABLE schedules (
  org_id TEXT NOT NULL, user_id TEXT NOT NULL,
  paused INTEGER NOT NULL DEFAULT 0,
  timezone TEXT NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
  brief_at TEXT NOT NULL DEFAULT '08:30',
  weekends INTEGER NOT NULL DEFAULT 0,
  quiet_start TEXT NOT NULL DEFAULT '18:30',
  quiet_end TEXT NOT NULL DEFAULT '08:00',
  PRIMARY KEY (org_id, user_id),
  FOREIGN KEY (org_id,user_id) REFERENCES memberships(org_id,user_id)
);
CREATE TABLE notification_targets (
  org_id TEXT NOT NULL, user_id TEXT NOT NULL, enabled INTEGER NOT NULL,
  verified_by TEXT NOT NULL, binding_digest TEXT NOT NULL,
  PRIMARY KEY (org_id,user_id),
  FOREIGN KEY (org_id,user_id) REFERENCES memberships(org_id,user_id)
);
CREATE TABLE snoozes (
  org_id TEXT NOT NULL, user_id TEXT NOT NULL, task_id TEXT NOT NULL,
  until_at TEXT NOT NULL,
  PRIMARY KEY (org_id,user_id,task_id),
  FOREIGN KEY (org_id,user_id) REFERENCES memberships(org_id,user_id)
);
CREATE TABLE deliveries (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL, user_id TEXT NOT NULL,
  kind TEXT NOT NULL, occurrence TEXT NOT NULL, channel TEXT NOT NULL,
  status TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL, retry_at TEXT, receipt TEXT,
  UNIQUE(org_id,user_id,kind,occurrence),
  FOREIGN KEY (org_id,user_id) REFERENCES memberships(org_id,user_id)
);
CREATE INDEX delivery_history ON deliveries(org_id,user_id,updated_at DESC);
CREATE TABLE files (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL, uploader TEXT NOT NULL,
  root_id TEXT NOT NULL, version INTEGER NOT NULL, name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('task','project','customer')),
  entity_id TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL,
  sha256 TEXT NOT NULL, object_key TEXT, status TEXT NOT NULL,
  created_at TEXT NOT NULL, expires_at TEXT NOT NULL,
  UNIQUE(org_id,root_id,version),
  UNIQUE(org_id,id),
  FOREIGN KEY (org_id,uploader) REFERENCES memberships(org_id,user_id)
);
CREATE INDEX file_context ON files(org_id,kind,entity_id,status,created_at DESC);
CREATE TABLE file_links (
  org_id TEXT NOT NULL, file_id TEXT NOT NULL, kind TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  PRIMARY KEY (org_id,file_id,kind,entity_id),
  FOREIGN KEY (org_id,file_id) REFERENCES files(org_id,id)
);
CREATE INDEX file_links_context ON file_links(org_id,kind,entity_id);
CREATE TABLE csv_jobs (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL, user_id TEXT NOT NULL,
  direction TEXT NOT NULL, kind TEXT NOT NULL, source TEXT NOT NULL,
  digest TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL, row_count INTEGER NOT NULL, skipped INTEGER NOT NULL, row_offset INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (org_id,user_id) REFERENCES memberships(org_id,user_id)
);
CREATE INDEX csv_job_owner ON csv_jobs(org_id,user_id,id);
CREATE TABLE import_rows (
  org_id TEXT NOT NULL, source TEXT NOT NULL, kind TEXT NOT NULL,
  external_id TEXT NOT NULL, digest TEXT NOT NULL, entity_id TEXT NOT NULL,
  job_id TEXT NOT NULL REFERENCES csv_jobs(id),
  PRIMARY KEY (org_id,source,kind,external_id)
);
CREATE INDEX imported_batch ON import_rows(org_id,job_id);
CREATE TABLE project_workdays (
  org_id TEXT NOT NULL, project_id TEXT NOT NULL, work_date TEXT NOT NULL,
  PRIMARY KEY (org_id,project_id,work_date),
  FOREIGN KEY (org_id,project_id) REFERENCES projects(org_id,id)
);
