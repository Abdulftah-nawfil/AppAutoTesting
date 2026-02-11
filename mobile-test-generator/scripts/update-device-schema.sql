-- Add new columns to devices table
ALTER TABLE devices ADD COLUMN manufacturer TEXT;
ALTER TABLE devices ADD COLUMN model TEXT;
ALTER TABLE devices ADD COLUMN version TEXT;
ALTER TABLE devices ADD COLUMN createdAt DATETIME DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE devices ADD COLUMN updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP;

-- Update existing records to have default values
UPDATE devices SET 
  manufacturer = 'Unknown',
  model = 'Unknown',
  version = 'Unknown',
  createdAt = CURRENT_TIMESTAMP,
  updatedAt = CURRENT_TIMESTAMP
WHERE manufacturer IS NULL;
