import { NextResponse } from "next/server"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

export async function POST(request) {
  try {
    const { packageName, deviceId } = await request.json()

    if (!packageName || !deviceId) {
      return NextResponse.json(
        {
          success: false,
          error: "Package name and device ID are required",
        },
        { status: 400 },
      )
    }

    let isInstalled = false

    // Determine platform based on device ID
    if (deviceId.includes("emulator-") || deviceId.length > 10) {
      // Android device
      isInstalled = await checkAndroidApp(deviceId, packageName)
    } else {
      // iOS simulator
      isInstalled = await checkIOSApp(deviceId, packageName)
    }

    return NextResponse.json({
      success: true,
      isInstalled,
      packageName,
      deviceId,
    })
  } catch (error) {
    console.error("App check error:", error)
    return NextResponse.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 },
    )
  }
}

async function checkAndroidApp(deviceId, packageName) {
  try {
    const { stdout } = await execAsync(`adb -s ${deviceId} shell pm list packages | grep ${packageName}`)
    return stdout.includes(packageName)
  } catch (error) {
    return false
  }
}

async function checkIOSApp(deviceId, packageName) {
  try {
    const { stdout } = await execAsync(`xcrun simctl listapps ${deviceId}`)
    return stdout.includes(packageName)
  } catch (error) {
    return false
  }
}
