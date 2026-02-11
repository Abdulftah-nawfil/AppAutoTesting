import { NextResponse } from "next/server"
import prisma, { testConnection, initializeDatabase } from "../../../lib/database.js"

export async function GET() {
  try {
    console.log("🔍 Running system check...")

    // Check database connection
    const dbConnected = await testConnection()
    if (!dbConnected) {
      return NextResponse.json({
        success: false,
        error: "Database connection failed",
        checks: {
          database: false,
          tables: false,
        },
      })
    }

    // Check if tables exist
    const tablesReady = await initializeDatabase()
    if (!tablesReady) {
      return NextResponse.json({
        success: false,
        error: "Database tables not ready",
        checks: {
          database: true,
          tables: false,
        },
      })
    }

    // Get basic stats
    const stats = await Promise.all([
      prisma.project.count().catch(() => 0),
      prisma.app.count().catch(() => 0),
      prisma.testCase.count().catch(() => 0),
      prisma.testRun.count().catch(() => 0),
      prisma.device.count().catch(() => 0),
    ])

    console.log("✅ System check completed successfully")

    return NextResponse.json({
      success: true,
      message: "System is ready",
      checks: {
        database: true,
        tables: true,
      },
      stats: {
        projects: stats[0],
        apps: stats[1],
        testCases: stats[2],
        testRuns: stats[3],
        devices: stats[4],
      },
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("❌ System check failed:", error)

    return NextResponse.json(
      {
        success: false,
        error: "System check failed: " + error.message,
        checks: {
          database: false,
          tables: false,
        },
      },
      { status: 500 },
    )
  }
}
