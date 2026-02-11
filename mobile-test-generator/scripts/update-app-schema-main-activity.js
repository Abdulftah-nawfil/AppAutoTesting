import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function updateAppSchema() {
  console.log("🔄 Adding mainActivity field to App model...")

  try {
    // Check if the column already exists
    const result = await prisma.$queryRaw`PRAGMA table_info(apps);`
    const columns = result.map((col) => col.name)

    if (columns.includes("mainActivity")) {
      console.log("✅ mainActivity column already exists")
    } else {
      console.log("📝 Adding mainActivity column...")

      // Add the column
      await prisma.$executeRaw`ALTER TABLE apps ADD COLUMN mainActivity TEXT;`

      console.log("✅ mainActivity column added successfully")
    }

    // Update existing apps with default main activity
    console.log("🔄 Updating existing apps with default main activities...")

    const apps = await prisma.app.findMany({
      where: {
        mainActivity: null,
      },
    })

    console.log(`📊 Found ${apps.length} apps without main activity`)

    for (const app of apps) {
      let mainActivity

      if (app.packageName) {
        mainActivity = `${app.packageName}.MainActivity`
      } else {
        // Generate from app name
        const cleanName = app.name.replace(/[^a-zA-Z0-9]/g, "").toLowerCase()
        mainActivity = `com.${cleanName}.MainActivity`
      }

      await prisma.app.update({
        where: { id: app.id },
        data: { mainActivity },
      })

      console.log(`✅ Updated ${app.name}: ${mainActivity}`)
    }

    console.log("✅ Schema update completed successfully!")
  } catch (error) {
    console.error("❌ Error updating schema:", error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

updateAppSchema().catch((error) => {
  console.error("❌ Script failed:", error)
  process.exit(1)
})
