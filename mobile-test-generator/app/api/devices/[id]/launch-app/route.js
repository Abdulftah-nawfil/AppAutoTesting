import { NextResponse } from "next/server"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

export async function POST(request, { params }) {
  try {
    const { id: deviceId } = params
    const { packageName } = await request.json()

    if (!deviceId) {
      return NextResponse.json({ success: false, error: "Device ID is required" }, { status: 400 })
    }

    if (!packageName) {
      return NextResponse.json({ success: false, error: "Package name is required" }, { status: 400 })
    }

    console.log("🚀 Launching app:", { deviceId, packageName })

    // Try multiple methods to launch the app
    const methods = [
      // Method 1: Use monkey to launch app
      `adb -s ${deviceId} shell monkey -p ${packageName} -c android.intent.category.LAUNCHER 1`,
      // Method 2: Use am start with main activity
      `adb -s ${deviceId} shell am start -n ${packageName}/.MainActivity`,
      // Method 3: Use am start with launcher intent
      `adb -s ${deviceId} shell am start -a android.intent.action.MAIN -c android.intent.category.LAUNCHER ${packageName}`,
    ]

    let success = false
    let lastError = null

    for (const command of methods) {
      try {
        console.log("🚀 Trying command:", command)
        await execAsync(command)
        success = true
        console.log("✅ App launched successfully with command:", command)
        break
      } catch (error) {
        console.log("❌ Command failed:", command, error.message)
        lastError = error
        continue
      }
    }

    if (!success) {
      throw lastError || new Error("All launch methods failed")
    }

    // Wait a moment for app to start
    await new Promise((resolve) => setTimeout(resolve, 2000))

    return NextResponse.json({
      success: true,
      packageName,
      deviceId,
      message: "App launched successfully",
    })
  } catch (error) {
    console.error("❌ App launch error:", error)
    return NextResponse.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 },
    )
  }
}
