import { NextResponse } from "next/server"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

export async function POST(request, { params }) {
  try {
    const { id: deviceId } = params
    const { appPath, packageName } = await request.json()

    console.log(`📱 Installing app ${packageName} on device ${deviceId}`)

    // Check if appPath and packageName are provided
    if (!appPath || !packageName) {
      return NextResponse.json({ success: false, error: "Missing appPath or packageName" }, { status: 400 })
    }

    // Install the app using ADB
    const installCommand = `adb -s ${deviceId} install "${appPath}"`
    console.log(`Executing: ${installCommand}`)

    const { stdout, stderr } = await execAsync(installCommand)

    if (stderr) {
      console.error("ADB install error:", stderr)
    }

    console.log("ADB install output:", stdout)

    // Check if installation was successful
    if (stdout.includes("Success")) {
      console.log("✅ App installed successfully")
      return NextResponse.json({
        success: true,
        message: `App ${packageName} installed on device ${deviceId}`,
      })
    } else {
      console.error("❌ App installation failed")
      return NextResponse.json({ success: false, error: "App installation failed: " + stdout }, { status: 500 })
    }
  } catch (error) {
    console.error("❌ Error installing app:", error)
    return NextResponse.json({ success: false, error: "Failed to install app: " + error.message }, { status: 500 })
  }
}
