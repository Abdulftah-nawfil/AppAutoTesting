import { NextResponse } from "next/server"
import { exec } from "child_process"
import { promisify } from "util"
import { readFile } from "fs/promises"
import path from "path"

const execAsync = promisify(exec)

export async function POST(request) {
  try {
    const { deviceId } = await request.json()

    if (!deviceId) {
      return NextResponse.json(
        {
          success: false,
          error: "Device ID is required",
        },
        { status: 400 },
      )
    }

    let screenshotPath

    // Determine if it's Android or iOS device
    if (deviceId.includes("emulator-") || deviceId.length > 10) {
      // Android device
      screenshotPath = await takeAndroidScreenshot(deviceId)
    } else {
      // iOS simulator
      screenshotPath = await takeIOSScreenshot(deviceId)
    }

    // Read screenshot file and convert to base64
    const screenshotBuffer = await readFile(screenshotPath)
    const base64Screenshot = `data:image/png;base64,${screenshotBuffer.toString("base64")}`

    return NextResponse.json({
      success: true,
      screenshot: base64Screenshot,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("Screenshot error:", error)
    return NextResponse.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 },
    )
  }
}

async function takeAndroidScreenshot(deviceId) {
  const timestamp = Date.now()
  const remotePath = `/sdcard/screenshot_${timestamp}.png`
  const localPath = path.join(process.cwd(), "temp", `screenshot_${timestamp}.png`)

  // Ensure temp directory exists
  await execAsync("mkdir -p temp")

  // Take screenshot on device
  await execAsync(`adb -s ${deviceId} shell screencap -p ${remotePath}`)

  // Pull screenshot to local machine
  await execAsync(`adb -s ${deviceId} pull ${remotePath} ${localPath}`)

  // Clean up remote file
  await execAsync(`adb -s ${deviceId} shell rm ${remotePath}`)

  return localPath
}

async function takeIOSScreenshot(deviceId) {
  const timestamp = Date.now()
  const localPath = path.join(process.cwd(), "temp", `screenshot_${timestamp}.png`)

  // Ensure temp directory exists
  await execAsync("mkdir -p temp")

  // Take screenshot using simctl
  await execAsync(`xcrun simctl io ${deviceId} screenshot ${localPath}`)

  return localPath
}
