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

    console.log("📱 Getting device info for:", deviceId)

    // Get device information
    const commands = {
      model: `adb -s ${deviceId} shell getprop ro.product.model`,
      brand: `adb -s ${deviceId} shell getprop ro.product.brand`,
      version: `adb -s ${deviceId} shell getprop ro.build.version.release`,
      sdk: `adb -s ${deviceId} shell getprop ro.build.version.sdk`,
      density: `adb -s ${deviceId} shell wm density`,
      size: `adb -s ${deviceId} shell wm size`,
    }

    const info = {}

    for (const [key, command] of Object.entries(commands)) {
      try {
        const { stdout } = await execAsync(command)
        info[key] = stdout.trim()
      } catch (error) {
        console.log(`❌ Failed to get ${key}:`, error.message)
        info[key] = "Unknown"
      }
    }

    console.log("✅ Device info retrieved:", info)

    return NextResponse.json({
      success: true,
      info,
    })
  } catch (error) {
    console.error("❌ Device info error:", error)
    return NextResponse.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 },
    )
  }
}
