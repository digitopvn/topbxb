-- A lead and a converted customer keep one identity, ACL and history.
CREATE TABLE crm_profiles (
 org_id TEXT NOT NULL, customer_id TEXT NOT NULL,
 stage TEXT NOT NULL CHECK(stage IN ('new','contacted','qualified','customer','retained','lost')),
 source TEXT NOT NULL, extras TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(extras)),
 next_on TEXT, PRIMARY KEY(org_id,customer_id),
 FOREIGN KEY(org_id,customer_id) REFERENCES customers(org_id,id)
);
CREATE TABLE crm_history (
 seq INTEGER PRIMARY KEY AUTOINCREMENT, org_id TEXT NOT NULL,customer_id TEXT NOT NULL,
 user_id TEXT NOT NULL,stage TEXT NOT NULL,reason TEXT,
 happened_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 FOREIGN KEY(org_id,customer_id) REFERENCES customers(org_id,id),
 FOREIGN KEY(org_id,user_id) REFERENCES memberships(org_id,user_id)
);
CREATE INDEX crm_journey ON crm_history(org_id,customer_id,seq);
CREATE TABLE crm_fields (
 org_id TEXT NOT NULL REFERENCES organizations(id), name TEXT NOT NULL COLLATE NOCASE,
 kind TEXT NOT NULL CHECK(kind IN ('text','number','date','choice')),
 choices TEXT NOT NULL CHECK(json_valid(choices)), PRIMARY KEY(org_id,name)
);
CREATE TABLE crm_segments (
 org_id TEXT NOT NULL REFERENCES organizations(id), name TEXT NOT NULL COLLATE NOCASE,
 criteria TEXT NOT NULL CHECK(json_valid(criteria)), PRIMARY KEY(org_id,name)
);
CREATE TABLE crm_duplicates (
 org_id TEXT NOT NULL, customer_id TEXT NOT NULL, canonical_id TEXT NOT NULL,
 PRIMARY KEY(org_id,customer_id), CHECK(customer_id<>canonical_id),
 FOREIGN KEY(org_id,customer_id) REFERENCES customers(org_id,id),
 FOREIGN KEY(org_id,canonical_id) REFERENCES customers(org_id,id)
);
CREATE TRIGGER crm_restore AFTER UPDATE OF archived ON customers
 WHEN NEW.archived=0 AND OLD.archived=1
 BEGIN DELETE FROM crm_duplicates WHERE org_id=NEW.org_id AND customer_id=NEW.id; END;
CREATE TABLE crm_relations (
 org_id TEXT NOT NULL, parent_id TEXT NOT NULL, child_id TEXT NOT NULL, relation TEXT NOT NULL,
 PRIMARY KEY(org_id,parent_id,child_id,relation), CHECK(parent_id<>child_id),
 FOREIGN KEY(org_id,parent_id) REFERENCES customers(org_id,id),
 FOREIGN KEY(org_id,child_id) REFERENCES customers(org_id,id)
);
CREATE TRIGGER crm_acyclic BEFORE INSERT ON crm_relations WHEN NEW.relation='subsidiary'
BEGIN
 SELECT RAISE(ABORT,'write_guard:cycle') WHERE EXISTS (
 WITH RECURSIVE descendants(id) AS (
 SELECT NEW.child_id UNION SELECT r.child_id FROM crm_relations r JOIN descendants d ON r.parent_id=d.id
 WHERE r.org_id=NEW.org_id AND r.relation='subsidiary'
 ) SELECT 1 FROM descendants WHERE id=NEW.parent_id);
END;
