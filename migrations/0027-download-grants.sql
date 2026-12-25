-- A short-lived link that lets an MCP client fetch one file for the person who asked.
-- Only the hash of the link is stored. The connection that asked is checked again on fetch.
CREATE TABLE download_grants(
  hash TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  connection TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('file','export')),
  ref TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX download_grants_expiry ON download_grants(expires_at);
