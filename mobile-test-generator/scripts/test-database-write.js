import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function testDatabaseWrite() {
  try {
    console.log("🧪 Testing database write operations...")

    // Test 1: Connect to database
    await prisma.$connect()
    console.log("✅ Database connection successful")

    // Test 2: Try to create a project
    const testProject = await prisma.project.create({
      data: {
        name: "Test Project",
        description: "Testing database write permissions",
      },
    })
    console.log("✅ Successfully created test project:", testProject.id)

    // Test 3: Try to update the project
    const updatedProject = await prisma.project.update({
      where: { id: testProject.id },
      data: { description: "Updated description" },
    })
    console.log("✅ Successfully updated test project")

    // Test 4: Clean up
    await prisma.project.delete({
      where: { id: testProject.id },
    })
    console.log("✅ Successfully deleted test project")

    console.log("🎉 All database write operations successful!")
  } catch (error) {
    console.error("❌ Database write test failed:", error.message)

    if (error.message.includes("readonly database")) {
      console.log("💡 This is still a readonly database issue")
      console.log("💡 Try running: sudo ./scripts/fix-readonly-database.sh")
    }

    throw error
  } finally {
    await prisma.$disconnect()
  }
}

testDatabaseWrite()
  .then(() => {
    console.log("✅ Database write test completed")
    process.exit(0)
  })
  .catch((error) => {
    console.error("❌ Database write test failed")
    process.exit(1)
  })
