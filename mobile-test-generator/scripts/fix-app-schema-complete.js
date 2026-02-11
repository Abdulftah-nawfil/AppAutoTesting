import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function fixAppSchemaComplete() {
  console.log("🔧 Starting complete App schema fix...")

  try {
    // First, let's check the current schema
    console.log("📊 Checking current database schema...")

    // Get all apps to see current structure
    const apps = await prisma.app.findMany({
      select: {
        id: true,
        name: true,
        packageName: true,
        // Don't select mainActivity or updatedAt yet as they might not exist
      },
    })

    console.log(`📱 Found ${apps.length} apps in database`)

    // Check if we need to add columns
    console.log("🔍 Checking if mainActivity and updatedAt columns exist...")

    try {
      // Try to query with the new fields
      await prisma.$queryRaw`SELECT mainActivity, updatedAt FROM apps LIMIT 1`
      console.log("✅ mainActivity and updatedAt columns already exist")
    } catch (error) {
      console.log("❌ Columns missing, need to add them")

      // Add the missing columns
      console.log("🔧 Adding mainActivity column...")
      await prisma.$executeRaw`ALTER TABLE apps ADD COLUMN mainActivity TEXT`

      console.log("🔧 Adding updatedAt column...")
      await prisma.$executeRaw`ALTER TABLE apps ADD COLUMN updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP`

      console.log("✅ Columns added successfully")
    }

    // Now update existing apps with default values
    console.log("📝 Updating existing apps with default values...")

    for (const app of apps) {
      try {
        let mainActivity = null

        if (app.packageName) {
          mainActivity = `${app.packageName}.MainActivity`
        } else {
          // Generate from app name
          const cleanName = app.name.replace(/[^a-zA-Z0-9]/g, "").toLowerCase()
          mainActivity = `com.${cleanName}.MainActivity`
        }

        await prisma.$executeRaw`
          UPDATE apps 
          SET mainActivity = ${mainActivity}, 
              updatedAt = CURRENT_TIMESTAMP 
          WHERE id = ${app.id}
        `

        console.log(`✅ Updated app: ${app.name} -> ${mainActivity}`)
      } catch (updateError) {
        console.error(`❌ Failed to update app ${app.name}:`, updateError.message)
      }
    }

    console.log("🎉 App schema fix completed successfully!")

    // Verify the fix
    console.log("🔍 Verifying the fix...")
    const updatedApps = await prisma.$queryRaw`
      SELECT id, name, packageName, mainActivity, updatedAt 
      FROM apps 
      LIMIT 5
    `

    console.log("📊 Sample updated apps:", updatedApps)
  } catch (error) {
    console.error("❌ Error fixing app schema:", error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

// Run the fix
fixAppSchemaComplete()
  .then(() => {
    console.log("✅ Schema fix completed")
    process.exit(0)
  })
  .catch((error) => {
    console.error("❌ Schema fix failed:", error)
    process.exit(1)
  })
