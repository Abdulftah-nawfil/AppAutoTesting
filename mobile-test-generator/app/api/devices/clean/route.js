import { NextResponse } from "next/server"
import prisma from "@/lib/database"

export async function POST() {
  try {
    console.log("🧹 Cleaning all devices from database...")

    // Start a transaction to ensure data consistency
    const result = await prisma.$transaction(async (tx) => {
      // First, delete all test runs (they have foreign key constraints to devices)
      const deleteTestRunsResult = await tx.testRun.deleteMany({})
      console.log(`Deleted ${deleteTestRunsResult.count} test runs`)

      // Now delete all devices
      const deleteDevicesResult = await tx.device.deleteMany({})
      console.log(`Deleted ${deleteDevicesResult.count} devices`)

      return {
        deletedTestRuns: deleteTestRunsResult.count,
        deletedDevices: deleteDevicesResult.count,
      }
    })

    return NextResponse.json({
      success: true,
      message: `Removed ${result.deletedDevices} devices and ${result.deletedTestRuns} test runs from database`,
      deletedDeviceCount: result.deletedDevices,
      deletedTestRunCount: result.deletedTestRuns,
    })
  } catch (error) {
    console.error("❌ Error cleaning devices:", error)
    return NextResponse.json(
      {
        success: false,
        error: "Failed to clean devices: " + error.message,
      },
      { status: 500 },
    )
  }
}
