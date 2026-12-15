-- A service connection belongs to exactly one confirmed route. Store the
-- digest only. A replacement chat never inherits a subscription.
CREATE TABLE reminder_wake_connections (
  key_hash TEXT PRIMARY KEY NOT NULL CHECK(length(key_hash)=64),
  route_ref TEXT NOT NULL UNIQUE REFERENCES private_reminder_routes(ref) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  pruned_seq INTEGER NOT NULL DEFAULT 0,
  armed_at TEXT
);

ALTER TABLE deliveries ADD COLUMN wake_id TEXT;
-- Intentionally survives deletion of the chat. A retry cannot follow a new destination.
ALTER TABLE deliveries ADD COLUMN wake_ref TEXT;
CREATE INDEX deliveries_waiting ON deliveries(status,updated_at) WHERE status='awaiting_agent';

-- An occurrence owns one delivery even across retries. Each new agent
-- attempt gets a fresh event ID so a delayed tool call cannot claim it.
CREATE TABLE reminder_wake_events (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id TEXT UNIQUE NOT NULL,
  delivery_id TEXT NOT NULL REFERENCES deliveries(id) ON DELETE CASCADE,
  key_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  checked_at TEXT,
  checked_revision TEXT,
  decision TEXT
);
CREATE INDEX reminder_wake_feed ON reminder_wake_events(key_hash,seq);
CREATE INDEX reminder_wake_expiry ON reminder_wake_events(expires_at);
CREATE TRIGGER remember_pruned_wake AFTER DELETE ON reminder_wake_events
BEGIN
  UPDATE reminder_wake_connections SET pruned_seq=MAX(pruned_seq,OLD.seq)
   WHERE key_hash=OLD.key_hash;
END;
CREATE VIEW active_reminder_wakes AS
 SELECT c.key_hash,r.org_id,r.user_id,r.ref,r.channel
 FROM reminder_wake_connections c
 JOIN private_reminder_routes r ON r.ref=c.route_ref
 JOIN reminder_preferences p ON p.org_id=r.org_id AND p.user_id=r.user_id
  AND p.binding_digest='private:'||r.ref AND p.channel=r.channel
 JOIN schedules s ON s.org_id=r.org_id AND s.user_id=r.user_id
 JOIN memberships m ON m.org_id=r.org_id AND m.user_id=r.user_id
 WHERE c.armed_at IS NOT NULL AND r.state='active' AND r.unlinking=0 AND s.paused=0 AND m.active=1
 AND NOT EXISTS (SELECT 1 FROM feature_overrides f WHERE f.org_id=r.org_id
  AND f.feature IN ('schedules','tasks','projects') AND f.enabled=0);
