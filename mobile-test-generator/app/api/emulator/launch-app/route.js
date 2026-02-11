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

    let result

    // Determine platform based on device ID
    if (deviceId.includes("emulator-") || deviceId.length > 10) {
      // Android device
      result = await launchAndroidApp(deviceId, packageName)
    } else {
      // iOS simulator
      result = await launchIOSApp(deviceId, packageName)
    }

    return NextResponse.json({
      success: true,
      result,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("App launch error:", error)
    return NextResponse.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 },
    )
  }
}

async function launchAndroidApp(deviceId, packageName) {
  // Get main activity
  const { stdout: dumpStdout } = await execAsync(
    `adb -s ${deviceId} shell pm dump ${packageName} | grep -A 1 "android.intent.action.MAIN"`,
  )

  let mainActivity = `${packageName}/.MainActivity`

  // Extract main activity from dump
  const activityMatch = dumpStdout.match(/([a-zA-Z0-9_.]+\/[a-zA-Z0-9_.]+)/)
  if (activityMatch) {
    mainActivity = activityMatch[1]
  }

  // Launch app
  await execAsync(`adb -s ${deviceId} shell am start -n ${mainActivity}`)

  // Wait for app to launch
  await new Promise((resolve) => setTimeout(resolve, 2000))

  return {
    platform: "Android",
    packageName,
    mainActivity,
    status: "launched",
  }
}

async function launchIOSApp(deviceId, packageName) {
  // Launch iOS app
  await execAsync(`xcrun simctl launch ${deviceId} ${packageName}`)

  // Wait for app to launch
  await new Promise((resolve) => setTimeout(resolve, 2000))

  return {
    platform: "iOS",
    packageName,
    status: "launched",
  }
}
