CREATE TABLE customers (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES organizations(id),
  name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'company' CHECK(kind IN ('company','individual')),
  owner_id TEXT, email TEXT, phone TEXT, notes TEXT, last_contact_at TEXT, next_step TEXT,
  archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0,1)),
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(org_id,id), FOREIGN KEY(org_id,owner_id) REFERENCES memberships(org_id,user_id)
);
CREATE INDEX customers_by_name ON customers(org_id,name COLLATE NOCASE);

CREATE TABLE contacts (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES organizations(id),
  name TEXT NOT NULL, email TEXT, phone TEXT, UNIQUE(org_id,id)
);
CREATE TABLE customer_contacts (
  org_id TEXT NOT NULL, customer_id TEXT NOT NULL, contact_id TEXT NOT NULL,
  role TEXT, valid_until TEXT,
  PRIMARY KEY(org_id,customer_id,contact_id),
  FOREIGN KEY(org_id,customer_id) REFERENCES customers(org_id,id),
  FOREIGN KEY(org_id,contact_id) REFERENCES contacts(org_id,id)
);

CREATE TABLE projects (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES organizations(id),
  name TEXT NOT NULL, team_id TEXT NOT NULL, customer_id TEXT, description TEXT,
  archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0,1)),
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(org_id,id),
  FOREIGN KEY(org_id,team_id) REFERENCES teams(org_id,id),
  FOREIGN KEY(org_id,customer_id) REFERENCES customers(org_id,id)
);
CREATE INDEX projects_by_team ON projects(org_id,team_id,archived);
CREATE INDEX projects_by_customer ON projects(org_id,customer_id);

CREATE TABLE tasks (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL, project_id TEXT NOT NULL, parent_id TEXT,
  title TEXT NOT NULL, description TEXT, assignee_id TEXT,
  status TEXT NOT NULL DEFAULT 'todo' CHECK(status IN ('todo','in_progress','blocked','done','cancelled')),
  progress INTEGER NOT NULL DEFAULT 0 CHECK(progress BETWEEN 0 AND 100), blocker TEXT,
  due_at TEXT, due_date TEXT, timezone TEXT NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
  archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0,1)),
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK(due_date IS NULL OR due_at IS NULL),
  UNIQUE(org_id,id), UNIQUE(org_id,project_id,id),
  FOREIGN KEY(org_id,project_id) REFERENCES projects(org_id,id),
  FOREIGN KEY(org_id,project_id,parent_id) REFERENCES tasks(org_id,project_id,id),
  FOREIGN KEY(org_id,assignee_id) REFERENCES memberships(org_id,user_id)
);
CREATE INDEX tasks_by_parent ON tasks(org_id,project_id,parent_id);
CREATE INDEX tasks_by_member ON tasks(org_id,assignee_id,archived,status,due_at);
CREATE INDEX tasks_by_due ON tasks(org_id,archived,due_at);

CREATE TABLE task_collaborators (
  org_id TEXT NOT NULL, task_id TEXT NOT NULL, user_id TEXT NOT NULL,
  PRIMARY KEY(org_id,task_id,user_id),
  FOREIGN KEY(org_id,task_id) REFERENCES tasks(org_id,id),
  FOREIGN KEY(org_id,user_id) REFERENCES memberships(org_id,user_id)
);
CREATE TABLE contributions (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL, task_id TEXT NOT NULL, user_id TEXT NOT NULL,
  action TEXT NOT NULL, note TEXT, source TEXT, version INTEGER NOT NULL, status TEXT NOT NULL, progress INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(org_id,task_id,version), UNIQUE(org_id,task_id,source),
  FOREIGN KEY(org_id,task_id) REFERENCES tasks(org_id,id),
  FOREIGN KEY(org_id,user_id) REFERENCES memberships(org_id,user_id)
);
CREATE TABLE task_dependencies (
  org_id TEXT NOT NULL, project_id TEXT NOT NULL, task_id TEXT NOT NULL, depends_on_id TEXT NOT NULL,
  PRIMARY KEY(org_id,task_id,depends_on_id),
  FOREIGN KEY(org_id,project_id,task_id) REFERENCES tasks(org_id,project_id,id),
  FOREIGN KEY(org_id,project_id,depends_on_id) REFERENCES tasks(org_id,project_id,id)
);

-- A parent waits for each child. Check that graph together with explicit prerequisites
-- inside the writer's transaction so concurrent changes cannot introduce a cycle.
CREATE VIEW work_edges AS
  SELECT org_id,parent_id AS src,id AS dst FROM tasks WHERE parent_id IS NOT NULL
  UNION ALL SELECT org_id,task_id,depends_on_id FROM task_dependencies;
CREATE TRIGGER check_parent_insert AFTER INSERT ON tasks WHEN NEW.parent_id IS NOT NULL BEGIN
  SELECT RAISE(ABORT,'work_cycle') WHERE NEW.id=NEW.parent_id;
END;
CREATE TRIGGER check_parent_update AFTER UPDATE OF parent_id ON tasks WHEN NEW.parent_id IS NOT NULL BEGIN
  SELECT RAISE(ABORT,'work_cycle') WHERE EXISTS (
    WITH RECURSIVE walk(id) AS (
      SELECT NEW.id UNION SELECT dst FROM work_edges JOIN walk ON src=walk.id WHERE org_id=NEW.org_id
    ) SELECT 1 FROM walk WHERE id=NEW.parent_id
  );
END;
CREATE TRIGGER check_dependency AFTER INSERT ON task_dependencies BEGIN
  SELECT RAISE(ABORT,'work_cycle') WHERE EXISTS (
    WITH RECURSIVE walk(id) AS (
      SELECT NEW.depends_on_id UNION SELECT dst FROM work_edges JOIN walk ON src=walk.id WHERE org_id=NEW.org_id
    ) SELECT 1 FROM walk WHERE id=NEW.task_id
  );
END;

CREATE TABLE entity_links (
  org_id TEXT NOT NULL REFERENCES organizations(id),
  from_kind TEXT NOT NULL CHECK(from_kind IN ('customer','project','task')), from_id TEXT NOT NULL,
  to_kind TEXT NOT NULL CHECK(to_kind IN ('customer','project','task')), to_id TEXT NOT NULL,
  relation TEXT NOT NULL DEFAULT 'related' CHECK(relation IN ('related','stakeholder','deliverable')),
  PRIMARY KEY(org_id,from_kind,from_id,to_kind,to_id,relation),
  CHECK(from_kind<>to_kind OR from_id<>to_id)
);
CREATE INDEX links_by_target ON entity_links(org_id,to_kind,to_id);
CREATE TABLE acl_entries (
  org_id TEXT NOT NULL REFERENCES organizations(id),
  kind TEXT NOT NULL CHECK(kind IN ('customer','project','task')), entity_id TEXT NOT NULL,
  subject_type TEXT NOT NULL CHECK(subject_type IN ('user','team')), subject_id TEXT NOT NULL,
  effect TEXT NOT NULL CHECK(effect IN ('allow','deny')),
  PRIMARY KEY(org_id,kind,entity_id,subject_type,subject_id)
);
