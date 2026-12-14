CREATE TABLE appointments (
 org_id TEXT NOT NULL,id TEXT NOT NULL,series_id TEXT NOT NULL,owner_id TEXT NOT NULL,project_id TEXT,
 title TEXT NOT NULL, starts_at TEXT NOT NULL,ends_at TEXT NOT NULL,timezone TEXT NOT NULL,location TEXT,
 status TEXT NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled','cancelled','done')),
 version INTEGER NOT NULL DEFAULT 1, PRIMARY KEY(org_id,id), CHECK(ends_at>starts_at),
 FOREIGN KEY(org_id,owner_id) REFERENCES memberships(org_id,user_id),
 FOREIGN KEY(org_id,project_id) REFERENCES projects(org_id,id)
);
CREATE INDEX meetings_by_time ON appointments(org_id,owner_id,status,starts_at);
CREATE TRIGGER meeting_conflict BEFORE INSERT ON appointments
 WHEN EXISTS(SELECT 1 FROM appointments WHERE org_id=NEW.org_id AND owner_id=NEW.owner_id AND status='scheduled'
 AND starts_at<NEW.ends_at AND ends_at>NEW.starts_at)
 BEGIN SELECT RAISE(ABORT,'meeting_conflict'); END;
CREATE TRIGGER moved_meeting_conflict BEFORE UPDATE OF starts_at,ends_at ON appointments
 WHEN NEW.status='scheduled' AND EXISTS(SELECT 1 FROM appointments WHERE org_id=NEW.org_id AND owner_id=NEW.owner_id AND status='scheduled'
 AND id<>NEW.id AND starts_at<NEW.ends_at AND ends_at>NEW.starts_at)
 BEGIN SELECT RAISE(ABORT,'meeting_conflict'); END;
CREATE TABLE creative_briefs(
 org_id TEXT NOT NULL,id TEXT NOT NULL,project_id TEXT NOT NULL, title TEXT NOT NULL,body TEXT NOT NULL,
 destination TEXT NOT NULL,provider TEXT NOT NULL,assignee_id TEXT NOT NULL,creator_id TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('draft','review','approved','claimed','delivered','cancelled')),
 reviewer_id TEXT, version INTEGER NOT NULL DEFAULT 1,receipt TEXT,scheduled_at TEXT,
 updated_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 PRIMARY KEY(org_id,id),FOREIGN KEY(org_id,project_id) REFERENCES projects(org_id,id),
 FOREIGN KEY(org_id,assignee_id) REFERENCES memberships(org_id,user_id),
 FOREIGN KEY(org_id,creator_id) REFERENCES memberships(org_id,user_id),
 FOREIGN KEY(org_id,reviewer_id) REFERENCES memberships(org_id,user_id)
);
CREATE UNIQUE INDEX creative_receipts ON creative_briefs(org_id,provider,receipt) WHERE receipt IS NOT NULL;
