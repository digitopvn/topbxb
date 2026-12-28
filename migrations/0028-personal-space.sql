-- A person's private workspace is local to their membership, including for owners.
CREATE TABLE personal_profiles (
  org_id TEXT NOT NULL, user_id TEXT NOT NULL,
  display_name TEXT NOT NULL, bio TEXT NOT NULL, job_title TEXT NOT NULL, avatar TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK(version > 0),
  updated_at TEXT NOT NULL,
  PRIMARY KEY(org_id,user_id),
  FOREIGN KEY(org_id,user_id) REFERENCES memberships(org_id,user_id)
);

CREATE TABLE personal_notes (
  org_id TEXT NOT NULL, user_id TEXT NOT NULL, id TEXT NOT NULL,
  title TEXT NOT NULL, body TEXT NOT NULL, archived INTEGER NOT NULL CHECK(archived IN (0,1)),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version > 0),
  updated_at TEXT NOT NULL,
  PRIMARY KEY(org_id,user_id,id),
  FOREIGN KEY(org_id,user_id) REFERENCES memberships(org_id,user_id)
);

CREATE TABLE personal_documents (
  org_id TEXT NOT NULL, user_id TEXT NOT NULL, id TEXT NOT NULL,
  name TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL CHECK(size BETWEEN 1 AND 26214400),
  sha256 TEXT NOT NULL, object_key TEXT UNIQUE NOT NULL,
  archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version > 0),
  updated_at TEXT NOT NULL,
  PRIMARY KEY(org_id,user_id,id),
  FOREIGN KEY(org_id,user_id) REFERENCES memberships(org_id,user_id)
);
