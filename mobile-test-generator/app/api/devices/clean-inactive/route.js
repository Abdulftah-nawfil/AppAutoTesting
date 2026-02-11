import { NextResponse } from "next/server"
import prisma from "@/lib/database"

export async function POST() {
  try {
    console.log("🧹 Cleaning inactive devices from database...")

    // Find all inactive devices
    const inactiveDevices = await prisma.device.findMany({
      where: {
        OR: [{ status: "disconnected" }, { status: "offline" }, { status: { not: "connected" } }],
      },
      include: {
        // Include test runs to check if there are any associated
        testRuns: {
          select: { id: true },
        },
      },
    })

    console.log(`Found ${inactiveDevices.length} inactive devices to remove`)

    if (inactiveDevices.length === 0) {
      return NextResponse.json({
        success: true,
        message: "No inactive devices found to clean",
        deletedCount: 0,
        deletedDevices: [],
      })
    }

    // Start a transaction to ensure data consistency
    const result = await prisma.$transaction(async (tx) => {
      let deletedTestRuns = 0
      let deletedDevices = 0

      // First, delete all test runs associated with inactive devices
      for (const device of inactiveDevices) {
        if (device.testRuns.length > 0) {
          console.log(`Deleting ${device.testRuns.length} test runs for device ${device.name} (${device.deviceId})`)

          const deleteTestRunsResult = await tx.testRun.deleteMany({
            where: {
              deviceId: device.deviceId,
            },
          })

          deletedTestRuns += deleteTestRunsResult.count
        }
      }

      console.log(`Deleted ${deletedTestRuns} test runs associated with inactive devices`)

      // Now delete the inactive devices
      const deleteDevicesResult = await tx.device.deleteMany({
        where: {
          OR: [{ status: "disconnected" }, { status: "offline" }, { status: { not: "connected" } }],
        },
      })

      deletedDevices = deleteDevicesResult.count
      console.log(`Deleted ${deletedDevices} inactive devices`)

      return {
        deletedTestRuns,
        deletedDevices,
        deviceDetails: inactiveDevices.map((d) => ({
          name: d.name,
          deviceId: d.deviceId,
          status: d.status,
          testRunsCount: d.testRuns.length,
        })),
      }
    })

    return NextResponse.json({
      success: true,
      message: `Removed ${result.deletedDevices} inactive devices and ${result.deletedTestRuns} associated test runs`,
      deletedDeviceCount: result.deletedDevices,
      deletedTestRunCount: result.deletedTestRuns,
      deletedDevices: result.deviceDetails,
    })
  } catch (error) {
    console.error("❌ Error cleaning inactive devices:", error)
    return NextResponse.json(
      {
        success: false,
        error: "Failed to clean inactive devices: " + error.message,
      },
      { status: 500 },
    )
  }
}
