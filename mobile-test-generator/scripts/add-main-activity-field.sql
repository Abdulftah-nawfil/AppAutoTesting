-- Add mainActivity field to apps table
ALTER TABLE apps ADD COLUMN mainActivity TEXT;

-- Update existing apps with default main activity based on package name
UPDATE apps 
SET mainActivity = packageName || '.MainActivity' 
WHERE packageName IS NOT NULL AND mainActivity IS NULL;

-- For apps without package name, use a generic default
UPDATE apps 
SET mainActivity = name || '.MainActivity' 
WHERE packageName IS NULL AND mainActivity IS NULL;
