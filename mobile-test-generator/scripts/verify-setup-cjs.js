const { PrismaClient } = require("@prisma/client")

const prisma = new PrismaClient()

async function verifySetup() {
  try {
    console.log("🔍 Verifying database setup...")

    // Test database connection
    await prisma.$connect()
    console.log("✅ Database connection successful")

    // Test each model
    const projectCount = await prisma.project.count()
    console.log(`✅ Projects table: ${projectCount} records`)

    const appCount = await prisma.app.count()
    console.log(`✅ Apps table: ${appCount} records`)

    const deviceCount = await prisma.device.count()
    console.log(`✅ Devices table: ${deviceCount} records`)

    const testCaseCount = await prisma.testCase.count()
    console.log(`✅ TestCases table: ${testCaseCount} records`)

    const testRunCount = await prisma.testRun.count()
    console.log(`✅ TestRuns table: ${testRunCount} records`)

    console.log("🎉 All tables are working correctly!")

    // Create a test project if none exist
    if (projectCount === 0) {
      console.log("📝 Creating test project...")
      const testProject = await prisma.project.create({
        data: {
          name: "Test Project",
          description: "Default test project for mobile app testing",
        },
      })
      console.log(`✅ Created test project: ${testProject.id}`)
    }
  } catch (error) {
    console.error("❌ Database verification failed:", error.message)
    console.log("\n💡 Try running: npm run setup-db")
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

verifySetup()
