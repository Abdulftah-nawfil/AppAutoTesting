const { PrismaClient } = require("@prisma/client")

async function verifyDatabase() {
  const prisma = new PrismaClient()

  try {
    console.log("🔍 Verifying database connection...")

    // Test connection
    await prisma.$connect()
    console.log("✅ Database connection successful")

    // Check if tables exist by trying to count records
    const projectCount = await prisma.project.count()
    const deviceCount = await prisma.device.count()
    const appCount = await prisma.app.count()
    const testCaseCount = await prisma.testCase.count()

    console.log("📊 Database Status:")
    console.log(`- Projects: ${projectCount}`)
    console.log(`- Devices: ${deviceCount}`)
    console.log(`- Apps: ${appCount}`)
    console.log(`- Test Cases: ${testCaseCount}`)

    console.log("✅ All tables are accessible!")
  } catch (error) {
    console.error("❌ Database verification failed:", error.message)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

verifyDatabase()
