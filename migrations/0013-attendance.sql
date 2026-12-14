-- Revisions are append-only. One version per shift and one pay run per employee/month.
CREATE TABLE attendance_revisions (
  org_id TEXT NOT NULL, id TEXT NOT NULL, version INTEGER NOT NULL CHECK(version>0),
  member_id TEXT NOT NULL, start_minute INTEGER NOT NULL, end_minute INTEGER NOT NULL CHECK(end_minute>start_minute),
  status TEXT NOT NULL CHECK(status IN ('pending','approved','rejected')), note TEXT, reason TEXT,
  changed_by TEXT NOT NULL, changed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(org_id,id,version),
  FOREIGN KEY(org_id,member_id) REFERENCES memberships(org_id,user_id),
  FOREIGN KEY(org_id,changed_by) REFERENCES memberships(org_id,user_id)
);
CREATE INDEX attendance_by_member ON attendance_revisions(org_id,member_id,start_minute,end_minute);
CREATE VIEW attendance_current AS SELECT r.* FROM attendance_revisions r
  WHERE r.version=(SELECT MAX(v.version) FROM attendance_revisions v WHERE v.org_id=r.org_id AND v.id=r.id);

CREATE TABLE payroll_revisions (
  org_id TEXT NOT NULL, id TEXT NOT NULL, version INTEGER NOT NULL CHECK(version>0),
  member_id TEXT NOT NULL, period TEXT NOT NULL, start_minute INTEGER NOT NULL, end_minute INTEGER NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('draft','approved','locked')),
  minutes INTEGER NOT NULL CHECK(minutes>0), hourly_rate INTEGER NOT NULL CHECK(hourly_rate>0),
  adjustment INTEGER NOT NULL, gross_pay INTEGER NOT NULL CHECK(gross_pay BETWEEN 0 AND 9007199254740991),
  sources TEXT NOT NULL CHECK(json_valid(sources)), adjustment_reason TEXT, reason TEXT,
  changed_by TEXT NOT NULL, changed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(org_id,id,version), UNIQUE(org_id,member_id,period,version),
  FOREIGN KEY(org_id,member_id) REFERENCES memberships(org_id,user_id),
  FOREIGN KEY(org_id,changed_by) REFERENCES memberships(org_id,user_id)
);
CREATE VIEW payroll_current AS SELECT r.* FROM payroll_revisions r
  WHERE r.version=(SELECT MAX(v.version) FROM payroll_revisions v WHERE v.org_id=r.org_id AND v.id=r.id);
