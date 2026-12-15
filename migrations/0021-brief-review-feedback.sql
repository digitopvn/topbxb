-- Feedback belongs to the returned draft, independently of the copy sent for approval.
ALTER TABLE creative_briefs ADD COLUMN feedback TEXT;

-- Older workers may resubmit or reassign a draft during a rolling upgrade or rollback.
-- Editing the draft leaves both of these columns untouched.
CREATE TRIGGER retire_brief_feedback AFTER UPDATE OF status,assignee_id ON creative_briefs
WHEN OLD.feedback IS NOT NULL AND NEW.feedback IS NOT NULL
BEGIN
  UPDATE creative_briefs SET feedback=NULL WHERE org_id=NEW.org_id AND id=NEW.id;
END;
