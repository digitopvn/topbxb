CREATE TABLE goals(
 org_id TEXT NOT NULL, id TEXT NOT NULL, member_id TEXT NOT NULL, period TEXT NOT NULL,
 name TEXT COLLATE NOCASE NOT NULL,kind TEXT NOT NULL CHECK(kind IN('kpi','objective','key_result')),
 parent_id TEXT, target REAL NOT NULL CHECK(target>0), unit TEXT NOT NULL, cadence TEXT NOT NULL,
 source TEXT NOT NULL CHECK(source IN ('manual','tasks_due')), version INTEGER NOT NULL DEFAULT 1,
 approved REAL, pending REAL, updated_at TEXT,
 PRIMARY KEY(org_id,id), UNIQUE(org_id,member_id,period,name), UNIQUE(org_id,member_id,period,id),
 FOREIGN KEY(org_id,member_id) REFERENCES memberships(org_id,user_id),
 FOREIGN KEY(org_id,member_id,period,parent_id) REFERENCES goals(org_id,member_id,period,id),
 CHECK((kind='key_result')=(parent_id IS NOT NULL))
);
CREATE TABLE goal_history(
 org_id TEXT NOT NULL, goal_id TEXT NOT NULL, version INTEGER NOT NULL, actor_id TEXT NOT NULL,
 action TEXT NOT NULL, value REAL NOT NULL, reason TEXT NOT NULL,
 happened_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 PRIMARY KEY(org_id,goal_id,version),
 FOREIGN KEY(org_id,actor_id) REFERENCES memberships(org_id,user_id),
 FOREIGN KEY(org_id,goal_id) REFERENCES goals(org_id,id)
);

-- Keep posted history reachable through every customer archive path, including older clients.
CREATE TRIGGER preserve_customer_history BEFORE UPDATE OF archived ON customers
 WHEN NEW.archived=1 AND OLD.archived=0 AND (
 EXISTS(SELECT 1 FROM finance_vendors WHERE org_id=OLD.org_id AND customer_id=OLD.id) OR
 EXISTS(SELECT 1 FROM sales_records WHERE org_id=OLD.org_id AND customer_id=OLD.id AND archived=0))
 BEGIN SELECT RAISE(ABORT,'customer_in_use'); END;
