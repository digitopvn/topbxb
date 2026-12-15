-- The client echoes a version per occurrence. The integrity digest stays on the server.
ALTER TABLE reminder_wake_events ADD COLUMN checked_version INTEGER NOT NULL DEFAULT 0;

-- An older instance can finish a check during a rolling upgrade. Invalidate
-- the published version if that writer replaced only the fingerprint.
CREATE TRIGGER advance_legacy_reminder_version
AFTER UPDATE OF checked_revision ON reminder_wake_events
WHEN OLD.checked_version > 0 AND NEW.checked_version = OLD.checked_version
 AND NEW.checked_revision IS NOT OLD.checked_revision
BEGIN
  UPDATE reminder_wake_events SET checked_version = OLD.checked_version + 1
  WHERE seq = NEW.seq;
END;
