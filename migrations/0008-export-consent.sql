-- A refresh preserves consent. Replacing the audience or permissions retires its jobs.
CREATE TRIGGER retire_consent_tasks AFTER DELETE ON oauthConsent BEGIN
 DELETE FROM export_tasks WHERE grant_kind='oauth' AND grant_id=OLD.id;
END;
CREATE TRIGGER retire_changed_tasks AFTER UPDATE OF scopes,resources ON oauthConsent
WHEN (SELECT json_group_array(value) FROM (SELECT DISTINCT value FROM json_each(OLD.scopes) ORDER BY value))
  <> (SELECT json_group_array(value) FROM (SELECT DISTINCT value FROM json_each(NEW.scopes) ORDER BY value))
  OR (SELECT json_group_array(value) FROM (SELECT DISTINCT value FROM json_each(OLD.resources) ORDER BY value))
  <> (SELECT json_group_array(value) FROM (SELECT DISTINCT value FROM json_each(NEW.resources) ORDER BY value))
BEGIN
 DELETE FROM export_tasks WHERE grant_kind='oauth' AND grant_id=OLD.id;
END;
