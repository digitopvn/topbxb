-- An offer cannot displace the member's confirmed route. Accepting a replacement
-- still requires a fresh choice because the preference pins the exact reference.
CREATE TABLE private_reminder_routes (
  org_id TEXT NOT NULL, user_id TEXT NOT NULL,
  channel TEXT NOT NULL CHECK(channel IN ('discord','telegram','zalo_personal')),
  ref TEXT PRIMARY KEY NOT NULL, credential TEXT NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('pending','active','paused')),
  unlinking INTEGER NOT NULL DEFAULT 0 CHECK(unlinking IN (0,1)),
  FOREIGN KEY(org_id,user_id) REFERENCES memberships(org_id,user_id)
);
CREATE UNIQUE INDEX private_reminder_slots
  ON private_reminder_routes(org_id,user_id,channel,state='pending');

-- Preserve legacy digests. A private:<ref> pin survives revocation to prevent
-- an implicit switch to email or a different private chat.
DROP TRIGGER clear_reminder_routes;
ALTER TABLE reminder_preferences RENAME TO previous_reminder_preferences;
CREATE TABLE reminder_preferences (
  org_id TEXT NOT NULL, user_id TEXT NOT NULL,
  channel TEXT NOT NULL CHECK(channel IN ('email','dewee','zalo_personal','discord','telegram')),
  binding_digest TEXT,
  CHECK((channel='email')=(binding_digest IS NULL)),
  PRIMARY KEY(org_id,user_id),
  FOREIGN KEY(org_id,user_id) REFERENCES memberships(org_id,user_id)
);
INSERT INTO reminder_preferences SELECT * FROM previous_reminder_preferences;
DROP TABLE previous_reminder_preferences;

CREATE TRIGGER clear_reminder_routes AFTER UPDATE OF active ON memberships WHEN NEW.active=0
BEGIN
  DELETE FROM private_reminder_routes WHERE org_id=NEW.org_id AND user_id=NEW.user_id;
  DELETE FROM reminder_preferences WHERE org_id=NEW.org_id AND user_id=NEW.user_id;
  DELETE FROM reminder_approvals WHERE org_id=NEW.org_id AND user_id=NEW.user_id;
  DELETE FROM notification_targets WHERE org_id=NEW.org_id AND user_id=NEW.user_id;
END;
