-- Keep existing single-route approvals and schedules intact. A typed approval
-- authorizes one private route, independently of the recipient's preference.
CREATE TABLE reminder_approvals (
  org_id TEXT NOT NULL, user_id TEXT NOT NULL,
  channel TEXT NOT NULL CHECK(channel IN ('zalo_personal','discord')),
  verified_by TEXT NOT NULL, binding_digest TEXT NOT NULL,
  PRIMARY KEY(org_id,user_id,channel),
  FOREIGN KEY(org_id,user_id) REFERENCES memberships(org_id,user_id),
  FOREIGN KEY(org_id,verified_by) REFERENCES memberships(org_id,user_id)
);
CREATE VIEW approved_reminder_routes AS
  SELECT org_id,user_id,'dewee' AS channel,binding_digest FROM notification_targets WHERE enabled=1
  UNION ALL
  SELECT org_id,user_id,channel,binding_digest FROM reminder_approvals;

CREATE TABLE reminder_preferences (
  org_id TEXT NOT NULL, user_id TEXT NOT NULL,
  channel TEXT NOT NULL CHECK(channel IN ('email','dewee','zalo_personal','discord')),
  binding_digest TEXT,
  CHECK((channel='email')=(binding_digest IS NULL)),
  PRIMARY KEY(org_id,user_id),
  FOREIGN KEY(org_id,user_id) REFERENCES memberships(org_id,user_id)
);

-- Rejoining a company must not restore an old private destination.
CREATE TRIGGER clear_reminder_routes AFTER UPDATE OF active ON memberships WHEN NEW.active=0
BEGIN
  DELETE FROM reminder_preferences WHERE org_id=NEW.org_id AND user_id=NEW.user_id;
  DELETE FROM reminder_approvals WHERE org_id=NEW.org_id AND user_id=NEW.user_id;
  DELETE FROM notification_targets WHERE org_id=NEW.org_id AND user_id=NEW.user_id;
END;
