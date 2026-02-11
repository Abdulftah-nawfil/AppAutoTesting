import { PrismaClient } from "@prisma/client"
import fs from "fs"

const prisma = new PrismaClient()

async function rebuildDatabase() {
  try {
    console.log("🔧 Rebuilding database with correct foreign key constraints...")

    // Step 1: Backup existing data
    console.log("💾 Backing up existing data...")

    const existingProjects = await prisma.project.findMany()
    const existingApps = await prisma.app.findMany()
    const existingDevices = await prisma.device.findMany()
    const existingTestCases = await prisma.testCase.findMany()

    console.log("📊 Backed up data:", {
      projects: existingProjects.length,
      apps: existingApps.length,
      devices: existingDevices.length,
      testCases: existingTestCases.length,
    })

    // Step 2: Delete all test runs (they have foreign key issues)
    console.log("🗑️ Clearing test runs...")
    await prisma.testRun.deleteMany()
    console.log("✅ Test runs cleared")

    // Step 3: Disconnect and reconnect Prisma
    await prisma.$disconnect()

    // Step 4: Delete the database file to start fresh
    const dbPath = "./prisma/dev.db"
    if (fs.existsSync(dbPath)) {
      fs.unlinkSync(dbPath)
      console.log("🗑️ Deleted existing database file")
    }

    // Step 5: Create new Prisma client and push schema
    console.log("🔄 Creating new database with correct schema...")

    // We'll use a shell command to push the schema
    const { exec } = await import("child_process")
    const { promisify } = await import("util")
    const execAsync = promisify(exec)

    try {
      await execAsync("npx prisma db push --force-reset --accept-data-loss")
      console.log("✅ Database schema pushed successfully")
    } catch (pushError) {
      console.error("❌ Error pushing schema:", pushError.message)
      throw pushError
    }

    // Step 6: Create new Prisma client
    const newPrisma = new PrismaClient()

    // Step 7: Restore data
    console.log("📥 Restoring data...")

    // Restore projects
    for (const project of existingProjects) {
      await newPrisma.project.create({
        data: {
          id: project.id,
          name: project.name,
          description: project.description,
          createdAt: project.createdAt,
          updatedAt: project.updatedAt,
        },
      })
    }
    console.log(`✅ Restored ${existingProjects.length} projects`)

    // Restore apps
    for (const app of existingApps) {
      await newPrisma.app.create({
        data: {
          id: app.id,
          name: app.name,
          fileName: app.fileName,
          originalName: app.originalName,
          filePath: app.filePath,
          fileSize: app.fileSize,
          platform: app.platform,
          packageName: app.packageName,
          bundleId: app.bundleId,
          version: app.version,
          size: app.size,
          uploadedAt: app.uploadedAt,
          projectId: app.projectId,
        },
      })
    }
    console.log(`✅ Restored ${existingApps.length} apps`)

    // Restore devices
    for (const device of existingDevices) {
      await newPrisma.device.create({
        data: {
          id: device.id,
          deviceId: device.deviceId,
          name: device.name,
          platform: device.platform,
          type: device.type,
          status: device.status,
          manufacturer: device.manufacturer,
          model: device.model,
          version: device.version,
          lastSeen: device.lastSeen,
          createdAt: device.createdAt,
          updatedAt: device.updatedAt,
        },
      })
    }
    console.log(`✅ Restored ${existingDevices.length} devices`)

    // Restore test cases
    for (const testCase of existingTestCases) {
      await newPrisma.testCase.create({
        data: {
          id: testCase.id,
          name: testCase.name,
          description: testCase.description,
          steps: testCase.steps,
          createdAt: testCase.createdAt,
          updatedAt: testCase.updatedAt,
          projectId: testCase.projectId,
          appId: testCase.appId,
        },
      })
    }
    console.log(`✅ Restored ${existingTestCases.length} test cases`)

    // Step 8: Test foreign key relationships
    console.log("🧪 Testing foreign key relationships...")

    const firstDevice = await newPrisma.device.findFirst()
    const firstTestCase = await newPrisma.testCase.findFirst()
    const firstProject = await newPrisma.project.findFirst()

    if (firstDevice && firstTestCase && firstProject) {
      console.log("✅ Found valid references for testing:", {
        deviceId: firstDevice.id,
        testCaseId: firstTestCase.id,
        projectId: firstProject.id,
      })

      // Try to create a test run
      const testRun = await newPrisma.testRun.create({
        data: {
          testCaseId: firstTestCase.id,
          deviceId: firstDevice.id,
          projectId: firstProject.id,
          status: "pending",
          result: JSON.stringify({ test: "Foreign key test" }),
          screenshots: JSON.stringify([]),
        },
      })

      console.log("✅ Successfully created test run with valid foreign keys:", testRun.id)

      // Clean up the test run
      await newPrisma.testRun.delete({
        where: { id: testRun.id },
      })

      console.log("✅ Test run cleaned up")
      console.log("🎉 Foreign key relationships are working correctly!")
    }

    await newPrisma.$disconnect()
    console.log("✅ Database rebuild completed successfully")
  } catch (error) {
    console.error("❌ Error rebuilding database:", error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

// Run the rebuild
rebuildDatabase()
  .then(() => {
    console.log("🎉 Database rebuild completed successfully")
    process.exit(0)
  })
  .catch((error) => {
    console.error("❌ Database rebuild failed:", error)
    process.exit(1)
  })
