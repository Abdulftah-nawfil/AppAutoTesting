import { NextResponse } from "next/server"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

export async function GET(request, { params }) {
  try {
    const { id: deviceId } = params

    if (!deviceId) {
      return NextResponse.json({ success: false, error: "Device ID is required" }, { status: 400 })
    }

    console.log("🔍 Checking device status:", deviceId)

    // Check if device is connected via ADB
    const { stdout } = await execAsync("adb devices -l")
    const devices = stdout
      .split("\n")
      .filter((line) => line.includes("\t"))
      .map((line) => {
        const parts = line.split("\t")
        return {
          id: parts[0],
          status: parts[1],
        }
      })

    const device = devices.find((d) => d.id === deviceId)

    if (!device) {
      return NextResponse.json({
        success: false,
        status: "not_found",
        error: "Device not found",
      })
    }

    if (device.status !== "device") {
      return NextResponse.json({
        success: false,
        status: "offline",
        error: "Device is not online",
      })
    }

    // Try to ping the device
    try {
      await execAsync(`adb -s ${deviceId} shell echo "ping"`)
      return NextResponse.json({
        success: true,
        status: "connected",
        deviceId: deviceId,
      })
    } catch (error) {
      return NextResponse.json({
        success: false,
        status: "error",
        error: "Device not responding",
      })
    }
  } catch (error) {
    console.error("❌ Device status check error:", error)
    return NextResponse.json(
      {
        success: false,
        status: "error",
        error: error.message,
      },
      { status: 500 },
    )
  }
}
