import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function verifySchema() {
  try {
    console.log("🔍 Verifying database schema...")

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
  } catch (error) {
    console.error("❌ Database verification failed:", error.message)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

verifySchema()
