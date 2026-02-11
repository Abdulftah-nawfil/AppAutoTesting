import Database from "better-sqlite3"
import fs from "fs"
import path from "path"

const dbPath = process.env.DATABASE_URL?.replace("file:", "") || "./database.db"

console.log("🔧 Fixing foreign key constraints...")
console.log("📁 Database path:", dbPath)

try {
  // Check if database exists
  if (!fs.existsSync(dbPath)) {
    console.error("❌ Database file not found:", dbPath)
    process.exit(1)
  }

  const db = new Database(dbPath)

  // Enable foreign keys
  db.pragma("foreign_keys = ON")

  console.log("📊 Current database structure:")

  // Check current testRuns table structure
  const testRunsInfo = db.pragma("table_info(testRuns)")
  console.log("testRuns table structure:", testRunsInfo)

  // Check current devices table structure
  const devicesInfo = db.pragma("table_info(devices)")
  console.log("devices table structure:", devicesInfo)

  // Check foreign key constraints
  const foreignKeys = db.pragma("foreign_key_list(testRuns)")
  console.log("Current foreign keys:", foreignKeys)

  // Check if we have any test runs
  const testRunCount = db.prepare("SELECT COUNT(*) as count FROM testRuns").get()
  console.log("Current test runs count:", testRunCount.count)

  // Check if we have any devices
  const deviceCount = db.prepare("SELECT COUNT(*) as count FROM devices").get()
  console.log("Current devices count:", deviceCount.count)

  // Show sample device data
  const sampleDevices = db.prepare("SELECT id, deviceId, name FROM devices LIMIT 5").all()
  console.log("Sample devices:", sampleDevices)

  if (foreignKeys.length === 0) {
    console.log("⚠️ No foreign key constraints found. Recreating table...")

    // Read and execute the SQL fix
    const sqlPath = path.join(process.cwd(), "scripts", "fix-foreign-key-schema.sql")
    if (fs.existsSync(sqlPath)) {
      const sql = fs.readFileSync(sqlPath, "utf8")

      // Split SQL into individual statements and execute
      const statements = sql.split(";").filter((stmt) => stmt.trim().length > 0)

      for (const statement of statements) {
        if (statement.trim().startsWith("--") || statement.trim().length === 0) {
          continue
        }

        try {
          console.log("Executing:", statement.trim().substring(0, 50) + "...")
          db.exec(statement)
        } catch (error) {
          if (!error.message.includes("no such table") && !error.message.includes("already exists")) {
            console.error("Error executing statement:", error.message)
          }
        }
      }

      console.log("✅ Schema fix completed")
    } else {
      console.log("📝 Creating foreign key constraints manually...")

      // Backup existing data
      console.log("📦 Backing up test runs...")
      const existingTestRuns = db.prepare("SELECT * FROM testRuns").all()

      // Drop and recreate table
      db.exec(`
        CREATE TABLE testRuns_new (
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
        )
      `)

      // Copy valid data back
      const insertStmt = db.prepare(`
        INSERT INTO testRuns_new 
        (id, testCaseId, deviceId, projectId, status, result, screenshots, duration, createdAt, startedAt, completedAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)

      let validCount = 0
      let invalidCount = 0

      for (const row of existingTestRuns) {
        try {
          // Check if foreign keys exist
          const testCaseExists = db.prepare("SELECT 1 FROM testCases WHERE id = ?").get(row.testCaseId)
          const deviceExists = db.prepare("SELECT 1 FROM devices WHERE id = ?").get(row.deviceId)
          const projectExists = db.prepare("SELECT 1 FROM projects WHERE id = ?").get(row.projectId)

          if (testCaseExists && deviceExists && projectExists) {
            insertStmt.run(
              row.id,
              row.testCaseId,
              row.deviceId,
              row.projectId,
              row.status,
              row.result,
              row.screenshots,
              row.duration,
              row.createdAt,
              row.startedAt,
              row.completedAt,
            )
            validCount++
          } else {
            console.log(`⚠️ Skipping invalid test run: ${row.id} (missing references)`)
            invalidCount++
          }
        } catch (error) {
          console.log(`⚠️ Error copying test run ${row.id}:`, error.message)
          invalidCount++
        }
      }

      // Replace old table
      db.exec("DROP TABLE testRuns")
      db.exec("ALTER TABLE testRuns_new RENAME TO testRuns")

      console.log(`✅ Restored ${validCount} valid test runs, skipped ${invalidCount} invalid ones`)
    }
  } else {
    console.log("✅ Foreign key constraints already exist")
  }

  // Verify the fix
  const newForeignKeys = db.pragma("foreign_key_list(testRuns)")
  console.log("✅ New foreign keys:", newForeignKeys)

  // Test foreign key constraints
  console.log("🧪 Testing foreign key constraints...")

  try {
    // Try to insert a test run with invalid device ID
    db.prepare(`
      INSERT INTO testRuns (id, testCaseId, deviceId, projectId, status) 
      VALUES ('test-invalid', 'invalid-test-case', 'invalid-device', 'invalid-project', 'pending')
    `).run()

    console.log("❌ Foreign key constraints are NOT working (invalid insert succeeded)")
  } catch (error) {
    console.log("✅ Foreign key constraints are working (invalid insert rejected)")
  }

  db.close()
  console.log("✅ Database schema fix completed successfully")
} catch (error) {
  console.error("❌ Error fixing database schema:", error)
  process.exit(1)
}
