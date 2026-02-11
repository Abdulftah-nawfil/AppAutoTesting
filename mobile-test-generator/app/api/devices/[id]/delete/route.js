import { NextResponse } from "next/server"
import prisma from "@/lib/database"

export async function DELETE(request, { params }) {
  const { id } = params

  try {
    console.log(`🗑️ Deleting device with ID: ${id}`)

    // Find the device first to check if it exists
    const device = await prisma.device.findUnique({
      where: { id },
      include: {
        testRuns: {
          select: { id: true },
        },
      },
    })

    if (!device) {
      return NextResponse.json(
        {
          success: false,
          error: `Device with ID ${id} not found`,
        },
        { status: 404 },
      )
    }

    // Start a transaction to ensure data consistency
    const result = await prisma.$transaction(async (tx) => {
      // First, delete all test runs associated with this device
      if (device.testRuns.length > 0) {
        console.log(`Deleting ${device.testRuns.length} test runs for device ${device.name} (${device.deviceId})`)

        const deleteTestRunsResult = await tx.testRun.deleteMany({
          where: {
            deviceId: device.deviceId,
          },
        })

        console.log(`Deleted ${deleteTestRunsResult.count} test runs`)
      }

      // Now delete the device
      const deleteDeviceResult = await tx.device.delete({
        where: { id },
      })

      return {
        device: deleteDeviceResult,
        testRunsDeleted: device.testRuns.length,
      }
    })

    console.log(
      `✅ Successfully deleted device ${device.name} (${device.deviceId}) and ${result.testRunsDeleted} test runs`,
    )

    return NextResponse.json({
      success: true,
      message: `Device deleted successfully along with ${result.testRunsDeleted} test runs`,
      device: result.device,
    })
  } catch (error) {
    console.error("❌ Error deleting device:", error)
    return NextResponse.json(
      {
        success: false,
        error: `Failed to delete device: ${error.message}`,
      },
      { status: 500 },
    )
  }
}
