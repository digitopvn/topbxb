-- whoami asks on every visit whether this member has recorded a change here.
-- The answer stays one index lookup however long the organization's history is.
CREATE INDEX audit_member ON audit_events(org_id,user_id);
