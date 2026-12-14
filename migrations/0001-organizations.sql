CREATE TABLE organizations(id TEXT PRIMARY KEY,name TEXT NOT NULL);
CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT UNIQUE COLLATE NOCASE NOT NULL,name TEXT NOT NULL,locale TEXT NOT NULL DEFAULT 'vi');
CREATE TABLE memberships(
 org_id TEXT REFERENCES organizations(id), user_id TEXT REFERENCES users(id),
 role TEXT NOT NULL CHECK(role IN('owner','admin','lead','member','viewer')),
 active INTEGER NOT NULL DEFAULT 1, PRIMARY KEY(org_id,user_id)
);
CREATE TABLE invites(org_id TEXT NOT NULL REFERENCES organizations(id),email TEXT NOT NULL COLLATE NOCASE,
 role TEXT NOT NULL,expires_at TEXT NOT NULL,invited_by TEXT,PRIMARY KEY(org_id,email));
CREATE TABLE teams(id TEXT PRIMARY KEY,org_id TEXT NOT NULL REFERENCES organizations(id),name TEXT NOT NULL COLLATE NOCASE,
 archived INTEGER NOT NULL DEFAULT 0,UNIQUE(org_id,id),UNIQUE(org_id,name));
CREATE TABLE team_members(org_id TEXT,team_id TEXT,user_id TEXT,PRIMARY KEY(org_id,team_id,user_id),
 FOREIGN KEY(org_id,team_id) REFERENCES teams(org_id,id),FOREIGN KEY(org_id,user_id) REFERENCES memberships(org_id,user_id));
CREATE TABLE feature_overrides(org_id TEXT REFERENCES organizations(id),feature TEXT,enabled INTEGER NOT NULL,PRIMARY KEY(org_id,feature));
CREATE TABLE audit_events(seq INTEGER PRIMARY KEY AUTOINCREMENT,org_id TEXT NOT NULL,user_id TEXT NOT NULL,action TEXT NOT NULL,entity TEXT NOT NULL,ref TEXT NOT NULL,trace_id TEXT,created_at TEXT NOT NULL);
CREATE INDEX audit_org ON audit_events(org_id,seq);
CREATE TABLE outbox(seq INTEGER PRIMARY KEY REFERENCES audit_events(seq),org_id TEXT NOT NULL,event TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE INDEX outbox_org ON outbox(org_id,seq);
CREATE TABLE write_guard(ok INTEGER CHECK (ok=1));
CREATE TABLE commands(org_id TEXT,user_id TEXT,action TEXT,key_hash TEXT,digest TEXT,created_at TEXT,done INTEGER DEFAULT 0,PRIMARY KEY(org_id,user_id,action,key_hash));
CREATE TABLE api_keys(id TEXT PRIMARY KEY,org_id TEXT,user_id TEXT,name TEXT NOT NULL,hash TEXT UNIQUE NOT NULL,scopes TEXT,expires_at TEXT NOT NULL,revoked_at TEXT,
 FOREIGN KEY(org_id,user_id) REFERENCES memberships(org_id,user_id));
