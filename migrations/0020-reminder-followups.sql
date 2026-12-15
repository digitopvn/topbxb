-- Legacy snoozes only mute. A separate opt-in keeps existing schedules silent
-- and leaves older workers' four-column snooze inserts compatible on rollback.
CREATE TABLE reminder_followups (
  org_id TEXT NOT NULL, user_id TEXT NOT NULL, task_id TEXT NOT NULL,
  until_at TEXT NOT NULL,
  binding TEXT NOT NULL,
  PRIMARY KEY (org_id,user_id,task_id),
  FOREIGN KEY (org_id,user_id,task_id) REFERENCES snoozes(org_id,user_id,task_id) ON DELETE CASCADE
);

-- A closed or handed-off task must not resurrect a private request on reopen.
CREATE TRIGGER retire_task_followup AFTER UPDATE OF assignee_id,status,archived ON tasks
WHEN OLD.assignee_id IS NOT NEW.assignee_id OR NEW.status IN ('done','cancelled') OR NEW.archived=1
BEGIN
  DELETE FROM snoozes WHERE org_id=OLD.org_id AND user_id=OLD.assignee_id AND task_id=OLD.id
    AND EXISTS (SELECT 1 FROM reminder_followups f WHERE f.org_id=OLD.org_id AND f.user_id=OLD.assignee_id AND f.task_id=OLD.id);
END;

-- A requested repeat keeps the same claim across deadline edits. Record
-- the overlapping deadline separately, so a late receipt cannot consume
-- another request or cause the regular scheduler to repeat the same notice.
ALTER TABLE deliveries ADD COLUMN covered_deadline TEXT;
ALTER TABLE deliveries ADD COLUMN covered_kind TEXT;
CREATE INDEX covered_reminders ON deliveries(org_id,user_id,covered_deadline,covered_kind)
  WHERE covered_deadline IS NOT NULL;
CREATE TRIGGER finish_task_followup AFTER UPDATE OF status ON deliveries
WHEN NEW.status IN ('accepted','failed','unknown') AND NEW.kind='followup'
  AND json_valid(NEW.occurrence)
BEGIN
  DELETE FROM reminder_followups WHERE org_id=NEW.org_id AND user_id=NEW.user_id
    AND task_id=json_extract(NEW.occurrence,'$[0]') AND until_at=json_extract(NEW.occurrence,'$[1]');
END;

CREATE TRIGGER revoke_task_followups AFTER UPDATE OF active ON memberships WHEN NEW.active=0
BEGIN
  DELETE FROM snoozes WHERE org_id=NEW.org_id AND user_id=NEW.user_id;
END;
