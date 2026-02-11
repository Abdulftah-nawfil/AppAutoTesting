-- Add fileName and originalName columns to the apps table
ALTER TABLE apps ADD COLUMN fileName TEXT;
ALTER TABLE apps ADD COLUMN originalName TEXT;
ALTER TABLE apps ADD COLUMN fileSize INTEGER;

-- Update existing records (if any) with default values
UPDATE apps SET fileName = filePath, originalName = name, fileSize = size WHERE fileName IS NULL;
