ALTER TABLE commands ADD COLUMN entity TEXT;
ALTER TABLE commands ADD COLUMN ref TEXT;
ALTER TABLE commands ADD COLUMN receipt TEXT;
CREATE INDEX command_retention ON commands(created_at);
