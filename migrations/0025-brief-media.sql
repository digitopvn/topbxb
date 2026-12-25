-- A brief carries the produced photos and videos so that approval covers them.
ALTER TABLE creative_briefs ADD COLUMN format TEXT NOT NULL DEFAULT 'text'
  CHECK(format IN ('text','photo','video','motion_video'));
ALTER TABLE creative_briefs ADD COLUMN media TEXT NOT NULL DEFAULT '[]';
ALTER TABLE creative_briefs ADD COLUMN media_version INTEGER;

-- An older worker does not show media to the reviewer or hand it over. During a rolling
-- upgrade or rollback it must not move such a brief towards publication.
CREATE TRIGGER require_brief_media BEFORE UPDATE OF status ON creative_briefs
WHEN OLD.status<>NEW.status AND NEW.status IN ('review','approved','claimed')
  AND (NEW.media<>'[]' OR NEW.format<>'text') AND NEW.media_version IS NOT NEW.version
BEGIN
  SELECT RAISE(ABORT,'brief_media_unsupported');
END;
