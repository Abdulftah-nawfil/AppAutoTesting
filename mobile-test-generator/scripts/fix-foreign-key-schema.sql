-- Check current schema and fix foreign key relationships

-- First, let's see the current structure
PRAGMA table_info(testRuns);
PRAGMA table_info(devices);
PRAGMA foreign_key_list(testRuns);

-- Drop foreign key constraint if it exists (SQLite doesn't support DROP CONSTRAINT directly)
-- We'll need to recreate the table with proper foreign key

-- Create a backup of existing data
CREATE TABLE testRuns_backup AS SELECT * FROM testRuns;

-- Drop the existing table
DROP TABLE testRuns;

-- Recreate testRuns table with proper foreign key relationship
CREATE TABLE testRuns (
    id TEXT PRIMARY KEY,
    testCaseId TEXT NOT NULL,
    deviceId TEXT NOT NULL,
    projectId TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    result TEXT,
    screenshots TEXT,
    duration INTEGER DEFAULT 0,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    startedAt DATETIME,
    completedAt DATETIME,
    FOREIGN KEY (testCaseId) REFERENCES testCases(id) ON DELETE CASCADE,
    FOREIGN KEY (deviceId) REFERENCES devices(id) ON DELETE CASCADE,
    FOREIGN KEY (projectId) REFERENCES projects(id) ON DELETE CASCADE
);

-- Restore data (only for records where foreign keys exist)
INSERT INTO testRuns 
SELECT tr.* FROM testRuns_backup tr
WHERE EXISTS (SELECT 1 FROM testCases tc WHERE tc.id = tr.testCaseId)
  AND EXISTS (SELECT 1 FROM devices d WHERE d.id = tr.deviceId)
  AND EXISTS (SELECT 1 FROM projects p WHERE p.id = tr.projectId);

-- Drop backup table
DROP TABLE testRuns_backup;

-- Verify the schema
PRAGMA table_info(testRuns);
PRAGMA foreign_key_list(testRuns);

-- Enable foreign key constraints
PRAGMA foreign_keys = ON;
