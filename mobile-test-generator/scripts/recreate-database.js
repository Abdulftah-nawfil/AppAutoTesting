import { PrismaClient } from "@prisma/client"
import fs from "fs"

async function recreateDatabase() {
  try {
    console.log("🔧 Recreating database with proper permissions...")

    const dbPath = "./prisma/dev.db"
    const prismaDir = "./prisma"

    // Step 1: Ensure prisma directory exists with correct permissions
    if (!fs.existsSync(prismaDir)) {
      console.log("📁 Creating prisma directory...")
      fs.mkdirSync(prismaDir, { recursive: true })
    }

    // Step 2: Remove existing database files
    const filesToRemove = [dbPath, `${dbPath}-journal`, `${dbPath}-wal`, `${dbPath}-shm`]

    for (const file of filesToRemove) {
      if (fs.existsSync(file)) {
        console.log(`🗑️ Removing ${file}...`)
        try {
          fs.unlinkSync(file)
        } catch (error) {
          console.warn(`⚠️ Could not remove ${file}:`, error.message)
        }
      }
    }

    // Step 3: Create new database using Prisma
    console.log("🏗️ Creating new database...")

    const { exec } = await import("child_process")
    const { promisify } = await import("util")
    const execAsync = promisify(exec)

    try {
      // Push schema to create new database
      const { stdout, stderr } = await execAsync("npx prisma db push --force-reset --accept-data-loss")
      console.log("✅ Database created successfully")
      if (stdout) console.log("📝 Output:", stdout)
      if (stderr) console.log("⚠️ Warnings:", stderr)
    } catch (pushError) {
      console.error("❌ Error creating database:", pushError.message)
      throw pushError
    }

    // Step 4: Set proper permissions on the new database file
    if (fs.existsSync(dbPath)) {
      console.log("🔧 Setting database file permissions...")
      fs.chmodSync(dbPath, 0o664) // rw-rw-r--
      console.log("✅ Database permissions set")
    }

    // Step 5: Test database connection
    console.log("🧪 Testing database connection...")
    const prisma = new PrismaClient()

    try {
      await prisma.$connect()
      console.log("✅ Database connection successful")

      // Test basic operations
      const projectCount = await prisma.project.count()
      console.log(`📊 Projects in database: ${projectCount}`)

      await prisma.$disconnect()
    } catch (connectionError) {
      console.error("❌ Database connection failed:", connectionError.message)
      throw connectionError
    }

    console.log("🎉 Database recreation completed successfully!")
  } catch (error) {
    console.error("❌ Error recreating database:", error)
    throw error
  }
}

// Run the recreation
recreateDatabase()
  .then(() => {
    console.log("🎉 Database recreation completed successfully")
    process.exit(0)
  })
  .catch((error) => {
    console.error("❌ Database recreation failed:", error)
    process.exit(1)
  })
