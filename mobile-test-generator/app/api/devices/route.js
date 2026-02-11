import { NextResponse } from "next/server"
import prisma from "../../../lib/database.js"
import RealAppiumTestRunner from "../../../lib/realAppiumTestRunner.js"

export async function GET() {
  try {
    console.log("🔍 Fetching devices and detecting running emulators...")

    // Get devices from database
    const dbDevices = await prisma.device.findMany({
      orderBy: { lastSeen: "desc" },
    })

    // Detect running emulators
    const testRunner = new RealAppiumTestRunner()
    const runningEmulators = await testRunner.getRunningEmulators()

    console.log(`📱 Found ${runningEmulators.length} running emulators`)

    // Update database with running emulators
    for (const emulator of runningEmulators) {
      try {
        await prisma.device.upsert({
          where: { deviceId: emulator.deviceId },
          update: {
            status: "connected",
            lastSeen: new Date(),
            name: emulator.name,
            platform: emulator.platform,
            version: emulator.version,
          },
          create: {
            deviceId: emulator.deviceId,
            name: emulator.name,
            platform: emulator.platform,
            version: emulator.version,
            manufacturer: emulator.manufacturer,
            model: emulator.model,
            type: emulator.type,
            status: "connected",
            lastSeen: new Date(),
          },
        })
      } catch (error) {
        console.warn(`⚠️ Failed to update device ${emulator.deviceId}:`, error.message)
      }
    }

    // Get updated devices from database
    const updatedDevices = await prisma.device.findMany({
      orderBy: { lastSeen: "desc" },
    })

    // Mark devices as disconnected if not in running emulators
    const runningDeviceIds = runningEmulators.map((e) => e.deviceId)
    const devicesToUpdate = updatedDevices.filter(
      (device) => !runningDeviceIds.includes(device.deviceId) && device.status === "connected",
    )

    for (const device of devicesToUpdate) {
      await prisma.device.update({
        where: { deviceId: device.deviceId },
        data: { status: "disconnected" },
      })
    }

    // Get final device list
    const finalDevices = await prisma.device.findMany({
      orderBy: { lastSeen: "desc" },
    })

    console.log(
      `✅ Returning ${finalDevices.length} devices (${finalDevices.filter((d) => d.status === "connected").length} connected)`,
    )

    return NextResponse.json({
      success: true,
      devices: finalDevices,
      runningEmulators: runningEmulators.length,
    })
  } catch (error) {
    console.error("❌ Error fetching devices:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch devices: " + error.message }, { status: 500 })
  }
}
