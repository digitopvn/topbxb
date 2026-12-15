-- A completed check-in is different from a missing plan. A new plan reopens
-- the queue regardless of which client or worker version wrote the customer.
ALTER TABLE crm_profiles ADD COLUMN follow_up_done INTEGER NOT NULL DEFAULT 0 CHECK(follow_up_done IN (0,1));

CREATE TRIGGER reopen_customer_followup AFTER UPDATE OF next_step ON customers
WHEN NEW.next_step IS NOT NULL
BEGIN
  UPDATE crm_profiles SET follow_up_done=0 WHERE org_id=NEW.org_id AND customer_id=NEW.id AND follow_up_done=1;
END;

CREATE TRIGGER reopen_dated_followup AFTER UPDATE OF next_on ON crm_profiles
WHEN NEW.next_on IS NOT NULL AND NEW.follow_up_done=1
BEGIN
  UPDATE crm_profiles SET follow_up_done=0 WHERE org_id=NEW.org_id AND customer_id=NEW.customer_id;
END;
