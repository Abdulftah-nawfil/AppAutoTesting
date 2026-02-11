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

    console.log("🔧 Running diagnostics for device:", deviceId)

    const diagnostics = {}

    // Check ADB version
    try {
      const { stdout: adbVersion } = await execAsync("adb version")
      diagnostics.adbVersion = adbVersion.split("\n")[0]
    } catch (error) {
      diagnostics.adbVersion = `Error: ${error.message}`
    }

    // Check connected devices
    try {
      const { stdout: devices } = await execAsync("adb devices -l")
      diagnostics.connectedDevices = devices
      diagnostics.deviceFound = devices.includes(deviceId)
    } catch (error) {
      diagnostics.connectedDevices = `Error: ${error.message}`
      diagnostics.deviceFound = false
    }

    // Check device properties
    if (diagnostics.deviceFound) {
      try {
        const { stdout: model } = await execAsync(`adb -s ${deviceId} shell getprop ro.product.model`)
        diagnostics.deviceModel = model.trim()
      } catch (error) {
        diagnostics.deviceModel = `Error: ${error.message}`
      }

      try {
        const { stdout: version } = await execAsync(`adb -s ${deviceId} shell getprop ro.build.version.release`)
        diagnostics.androidVersion = version.trim()
      } catch (error) {
        diagnostics.androidVersion = `Error: ${error.message}`
      }

      try {
        const { stdout: api } = await execAsync(`adb -s ${deviceId} shell getprop ro.build.version.sdk`)
        diagnostics.apiLevel = api.trim()
      } catch (error) {
        diagnostics.apiLevel = `Error: ${error.message}`
      }

      // Check screen state
      try {
        const { stdout: screenState } = await execAsync(`adb -s ${deviceId} shell dumpsys power | grep "Display Power"`)
        diagnostics.screenState = screenState.trim()
      } catch (error) {
        diagnostics.screenState = `Error: ${error.message}`
      }

      // Check storage space
      try {
        const { stdout: storage } = await execAsync(`adb -s ${deviceId} shell df /sdcard`)
        diagnostics.storageInfo = storage
      } catch (error) {
        diagnostics.storageInfo = `Error: ${error.message}`
      }

      // Test basic screencap command
      try {
        const { stdout, stderr } = await execAsync(`adb -s ${deviceId} shell screencap --help`, { timeout: 5000 })
        diagnostics.screencapSupport = "Available"
        diagnostics.screencapHelp = stdout || stderr
      } catch (error) {
        diagnostics.screencapSupport = `Error: ${error.message}`
      }

      // Check permissions
      try {
        const { stdout: permissions } = await execAsync(`adb -s ${deviceId} shell ls -la /sdcard/`)
        diagnostics.sdcardPermissions = "Accessible"
      } catch (error) {
        diagnostics.sdcardPermissions = `Error: ${error.message}`
      }

      // Test simple shell command
      try {
        const { stdout: echo } = await execAsync(`adb -s ${deviceId} shell echo "test"`)
        diagnostics.shellAccess = echo.trim() === "test" ? "Working" : "Failed"
      } catch (error) {
        diagnostics.shellAccess = `Error: ${error.message}`
      }
    }

    return NextResponse.json({
      success: true,
      diagnostics,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("❌ Diagnostics error:", error)
    return NextResponse.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 },
    )
  }
}
