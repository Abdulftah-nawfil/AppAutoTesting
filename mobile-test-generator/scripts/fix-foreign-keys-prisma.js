import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function fixForeignKeys() {
  try {
    console.log("🔧 Fixing foreign key constraints with Prisma...")

    // Check current database state
    console.log("📊 Checking current database state...")

    const deviceCount = await prisma.device.count()
    const testCaseCount = await prisma.testCase.count()
    const projectCount = await prisma.project.count()
    const testRunCount = await prisma.testRun.count()

    console.log("📈 Current counts:", {
      devices: deviceCount,
      testCases: testCaseCount,
      projects: projectCount,
      testRuns: testRunCount,
    })

    // Show sample devices
    const sampleDevices = await prisma.device.findMany({
      take: 5,
      select: {
        id: true,
        deviceId: true,
        name: true,
        status: true,
      },
    })
    console.log("📱 Sample devices:", sampleDevices)

    // Check for orphaned test runs (test runs with invalid foreign keys)
    console.log("🔍 Checking for orphaned test runs...")

    const testRuns = await prisma.testRun.findMany({
      select: {
        id: true,
        deviceId: true,
        testCaseId: true,
        projectId: true,
      },
    })

    let orphanedCount = 0
    const orphanedTestRuns = []

    for (const testRun of testRuns) {
      try {
        // Check if device exists
        const device = await prisma.device.findUnique({
          where: { id: testRun.deviceId },
        })

        // Check if test case exists
        const testCase = await prisma.testCase.findUnique({
          where: { id: testRun.testCaseId },
        })

        // Check if project exists
        const project = await prisma.project.findUnique({
          where: { id: testRun.projectId },
        })

        if (!device || !testCase || !project) {
          orphanedTestRuns.push({
            id: testRun.id,
            missingDevice: !device,
            missingTestCase: !testCase,
            missingProject: !project,
            deviceId: testRun.deviceId,
            testCaseId: testRun.testCaseId,
            projectId: testRun.projectId,
          })
          orphanedCount++
        }
      } catch (error) {
        console.log(`⚠️ Error checking test run ${testRun.id}:`, error.message)
        orphanedCount++
        orphanedTestRuns.push({
          id: testRun.id,
          error: error.message,
        })
      }
    }

    console.log(`🔍 Found ${orphanedCount} orphaned test runs`)

    if (orphanedCount > 0) {
      console.log("🗑️ Orphaned test runs details:", orphanedTestRuns.slice(0, 5))

      console.log("🧹 Cleaning up orphaned test runs...")

      // Delete orphaned test runs
      for (const orphaned of orphanedTestRuns) {
        try {
          await prisma.testRun.delete({
            where: { id: orphaned.id },
          })
          console.log(`✅ Deleted orphaned test run: ${orphaned.id}`)
        } catch (error) {
          console.log(`⚠️ Could not delete test run ${orphaned.id}:`, error.message)
        }
      }

      console.log(`✅ Cleaned up ${orphanedCount} orphaned test runs`)
    } else {
      console.log("✅ No orphaned test runs found")
    }

    // Verify foreign key relationships are working
    console.log("🧪 Testing foreign key relationships...")

    // Try to create a test run with valid foreign keys
    const firstDevice = await prisma.device.findFirst()
    const firstTestCase = await prisma.testCase.findFirst()
    const firstProject = await prisma.project.findFirst()

    if (firstDevice && firstTestCase && firstProject) {
      console.log("✅ Found valid references for testing:", {
        deviceId: firstDevice.id,
        testCaseId: firstTestCase.id,
        projectId: firstProject.id,
      })

      // Try to create a test test run
      try {
        const testRun = await prisma.testRun.create({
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
        await prisma.testRun.delete({
          where: { id: testRun.id },
        })

        console.log("✅ Test run cleaned up")
        console.log("🎉 Foreign key relationships are working correctly!")
      } catch (error) {
        console.error("❌ Failed to create test run with valid foreign keys:", error.message)
        console.error("❌ This indicates a foreign key constraint issue")

        if (error.message.includes("Foreign key constraint")) {
          console.log("🔧 Foreign key constraint error detected")
          console.log("💡 This might be a Prisma schema issue")
          console.log("📝 Please check your prisma/schema.prisma file")
        }
      }
    } else {
      console.log("⚠️ Cannot test foreign keys - missing required data:", {
        hasDevice: !!firstDevice,
        hasTestCase: !!firstTestCase,
        hasProject: !!firstProject,
      })
    }

    console.log("✅ Foreign key fix completed")
  } catch (error) {
    console.error("❌ Error fixing foreign keys:", error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

// Run the fix
fixForeignKeys()
  .then(() => {
    console.log("🎉 Database foreign key fix completed successfully")
    process.exit(0)
  })
  .catch((error) => {
    console.error("❌ Database foreign key fix failed:", error)
    process.exit(1)
  })
