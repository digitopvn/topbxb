-- OAuth consent applies to a single person, organization and client. Compare sets
-- so merely reordering scopes doesn't interrupt an existing connection.
CREATE TRIGGER replace_consent AFTER UPDATE OF scopes,resources ON oauthConsent
WHEN (SELECT json_group_array(value) FROM (SELECT DISTINCT value FROM json_each(OLD.scopes) ORDER BY value))
  <> (SELECT json_group_array(value) FROM (SELECT DISTINCT value FROM json_each(NEW.scopes) ORDER BY value))
  OR (SELECT json_group_array(value) FROM (SELECT DISTINCT value FROM json_each(OLD.resources) ORDER BY value))
  <> (SELECT json_group_array(value) FROM (SELECT DISTINCT value FROM json_each(NEW.resources) ORDER BY value))
BEGIN
  DELETE FROM oauthAccessToken WHERE referenceId=OLD.referenceId AND userId=OLD.userId AND clientId=OLD.clientId;
  DELETE FROM oauthRefreshToken WHERE referenceId=OLD.referenceId AND userId=OLD.userId AND clientId=OLD.clientId;
  DELETE FROM verification WHERE CASE WHEN json_valid(value) THEN
    json_extract(value,'$.type')='authorization_code' AND json_extract(value,'$.referenceId')=OLD.referenceId AND
    json_extract(value,'$.userId')=OLD.userId AND json_extract(value,'$.query.client_id')=OLD.clientId END;
END;
