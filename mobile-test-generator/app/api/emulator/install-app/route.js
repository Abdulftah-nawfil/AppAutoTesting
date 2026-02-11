import { NextResponse } from "next/server"
import { exec } from "child_process"
import { promisify } from "util"
import path from "path"

const execAsync = promisify(exec)

export async function POST(request) {
  try {
    const { appFile, deviceId, packageName } = await request.json()

    if (!appFile || !deviceId) {
      return NextResponse.json(
        {
          success: false,
          error: "App file and device ID are required",
        },
        { status: 400 },
      )
    }

    // Get app file path
    const appPath = path.join(process.cwd(), "uploads", appFile)

    let result

    if (appPath.endsWith(".apk")) {
      result = await installAndroidApp(deviceId, appPath)
    } else if (appPath.endsWith(".ipa")) {
      result = await installIOSApp(deviceId, appPath)
    } else {
      throw new Error("Unsupported app file format")
    }

    return NextResponse.json({
      success: true,
      result,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("App installation error:", error)
    return NextResponse.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 },
    )
  }
}

async function installAndroidApp(deviceId, appPath) {
  // Install APK on Android device
  const { stdout, stderr } = await execAsync(`adb -s ${deviceId} install -r "${appPath}"`)

  if (stderr && stderr.includes("INSTALL_FAILED")) {
    throw new Error(`Installation failed: ${stderr}`)
  }

  return {
    platform: "Android",
    status: "installed",
    output: stdout,
  }
}

async function installIOSApp(deviceId, appPath) {
  // Install IPA on iOS simulator
  const { stdout, stderr } = await execAsync(`xcrun simctl install ${deviceId} "${appPath}"`)

  if (stderr) {
    throw new Error(`Installation failed: ${stderr}`)
  }

  return {
    platform: "iOS",
    status: "installed",
    output: stdout,
  }
}
