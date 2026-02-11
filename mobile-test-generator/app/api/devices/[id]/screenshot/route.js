import { NextResponse } from "next/server"
import { exec } from "child_process"
import { promisify } from "util"
import fs from "fs"
import path from "path"

const execAsync = promisify(exec)

export async function GET(request, { params }) {
  try {
    const { id: deviceId } = params

    if (!deviceId) {
      return NextResponse.json({ success: false, error: "Device ID is required" }, { status: 400 })
    }

    console.log("📸 Taking screenshot for device:", deviceId)

    // Create temp directory if it doesn't exist
    const tempDir = path.join(process.cwd(), "temp")
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true })
    }

    const screenshotPath = path.join(tempDir, `screenshot_${deviceId}_${Date.now()}.png`)
    const deviceScreenshotPath = "/sdcard/screenshot.png"

    // First, check if device is connected
    try {
      const { stdout: deviceCheck } = await execAsync(`adb devices`)
      if (!deviceCheck.includes(deviceId)) {
        console.error("❌ Device not found in adb devices")
        return NextResponse.json({
          success: false,
          error: `Device ${deviceId} not found. Please check device connection.`,
        })
      }
      console.log("✅ Device found in adb devices")
    } catch (error) {
      console.error("❌ Failed to check device connection:", error.message)
      return NextResponse.json({
        success: false,
        error: "Failed to check device connection. Is ADB running?",
      })
    }

    // Method 1: Try exec-out (fastest method)
    try {
      console.log("📸 Attempting exec-out method...")
      const { stdout, stderr } = await execAsync(`adb -s ${deviceId} exec-out screencap -p`, {
        encoding: "buffer",
        maxBuffer: 10 * 1024 * 1024, // 10MB buffer
      })

      if (stdout && stdout.length > 1000) {
        // Convert buffer to base64
        const base64Screenshot = stdout.toString("base64")
        console.log("✅ Screenshot captured via exec-out method")

        // Clean up any temp files
        try {
          if (fs.existsSync(screenshotPath)) {
            fs.unlinkSync(screenshotPath)
          }
        } catch (cleanupError) {
          console.warn("⚠️ Failed to cleanup temp file:", cleanupError.message)
        }

        return NextResponse.json({
          success: true,
          screenshot: base64Screenshot,
          method: "exec-out",
          size: stdout.length,
        })
      } else {
        console.log("⚠️ exec-out returned insufficient data, trying alternative method...")
      }
    } catch (execOutError) {
      console.log("⚠️ exec-out failed:", execOutError.message, "- trying screencap + pull method...")
    }

    // Method 2: Traditional screencap + pull
    try {
      console.log("📸 Using screencap + pull method...")

      // Take screenshot on device
      await execAsync(`adb -s ${deviceId} shell screencap -p ${deviceScreenshotPath}`)
      console.log("✅ Screenshot taken on device")

      // Pull screenshot to local machine
      await execAsync(`adb -s ${deviceId} pull ${deviceScreenshotPath} "${screenshotPath}"`)
      console.log("✅ Screenshot pulled from device")

      // Clean up device screenshot
      try {
        await execAsync(`adb -s ${deviceId} shell rm ${deviceScreenshotPath}`)
      } catch (rmError) {
        console.warn("⚠️ Failed to remove device screenshot:", rmError.message)
      }

      // Check if file exists and read it
      if (fs.existsSync(screenshotPath)) {
        const screenshotBuffer = fs.readFileSync(screenshotPath)
        const base64Screenshot = screenshotBuffer.toString("base64")

        // Clean up local file
        try {
          fs.unlinkSync(screenshotPath)
        } catch (cleanupError) {
          console.warn("⚠️ Failed to cleanup local file:", cleanupError.message)
        }

        console.log("✅ Screenshot captured via screencap + pull method")
        return NextResponse.json({
          success: true,
          screenshot: base64Screenshot,
          method: "screencap-pull",
          size: screenshotBuffer.length,
        })
      } else {
        console.error("❌ Screenshot file not found after pull")
      }
    } catch (pullError) {
      console.error("❌ screencap + pull failed:", pullError.message)
    }

    // Method 3: Try alternative screencap command with different path
    try {
      console.log("📸 Trying alternative screencap method...")
      const altScreenshotPath = "/data/local/tmp/screenshot.png"

      await execAsync(`adb -s ${deviceId} shell screencap -p ${altScreenshotPath}`)
      await execAsync(`adb -s ${deviceId} pull ${altScreenshotPath} "${screenshotPath}"`)

      // Clean up device file
      try {
        await execAsync(`adb -s ${deviceId} shell rm ${altScreenshotPath}`)
      } catch (rmError) {
        console.warn("⚠️ Failed to remove alt device screenshot:", rmError.message)
      }

      if (fs.existsSync(screenshotPath)) {
        const screenshotBuffer = fs.readFileSync(screenshotPath)
        const base64Screenshot = screenshotBuffer.toString("base64")

        // Clean up local file
        try {
          fs.unlinkSync(screenshotPath)
        } catch (cleanupError) {
          console.warn("⚠️ Failed to cleanup alt local file:", cleanupError.message)
        }

        console.log("✅ Screenshot captured via alternative method")
        return NextResponse.json({
          success: true,
          screenshot: base64Screenshot,
          method: "alternative",
          size: screenshotBuffer.length,
        })
      }
    } catch (altError) {
      console.error("❌ Alternative method failed:", altError.message)
    }

    // Method 4: Try with different encoding
    try {
      console.log("📸 Trying raw screencap method...")
      const { stdout } = await execAsync(`adb -s ${deviceId} shell screencap`, {
        encoding: "buffer",
        maxBuffer: 10 * 1024 * 1024,
      })

      if (stdout && stdout.length > 1000) {
        const base64Screenshot = stdout.toString("base64")
        console.log("✅ Screenshot captured via raw screencap method")

        return NextResponse.json({
          success: true,
          screenshot: base64Screenshot,
          method: "raw-screencap",
          size: stdout.length,
        })
      }
    } catch (rawError) {
      console.error("❌ Raw screencap method failed:", rawError.message)
    }

    // Method 5: Last resort - try with shell escape
    try {
      console.log("📸 Trying shell escape method...")
      await execAsync(`adb -s ${deviceId} shell "screencap -p | base64" > "${screenshotPath}.b64"`)

      if (fs.existsSync(`${screenshotPath}.b64`)) {
        const base64Data = fs.readFileSync(`${screenshotPath}.b64`, "utf8").trim()

        // Clean up temp file
        try {
          fs.unlinkSync(`${screenshotPath}.b64`)
        } catch (cleanupError) {
          console.warn("⚠️ Failed to cleanup base64 file:", cleanupError.message)
        }

        if (base64Data && base64Data.length > 100) {
          console.log("✅ Screenshot captured via shell escape method")
          return NextResponse.json({
            success: true,
            screenshot: base64Data,
            method: "shell-escape",
            size: base64Data.length,
          })
        }
      }
    } catch (escapeError) {
      console.error("❌ Shell escape method failed:", escapeError.message)
    }

    // If all methods failed, provide detailed error information
    console.error("❌ All screenshot methods failed")

    // Get device info for debugging
    let deviceInfo = "Unknown"
    try {
      const { stdout: deviceInfoOutput } = await execAsync(`adb -s ${deviceId} shell getprop ro.build.version.release`)
      deviceInfo = deviceInfoOutput.trim()
    } catch (infoError) {
      console.warn("⚠️ Failed to get device info:", infoError.message)
    }

    return NextResponse.json({
      success: false,
      error: `All screenshot methods failed for device ${deviceId}. Device info: Android ${deviceInfo}. Please check:
      1. Device is connected and authorized
      2. USB debugging is enabled
      3. Device has sufficient storage space
      4. ADB has proper permissions`,
      deviceInfo,
      attemptedMethods: ["exec-out", "screencap-pull", "alternative", "raw-screencap", "shell-escape"],
    })
  } catch (error) {
    console.error("❌ Screenshot error:", error)
    return NextResponse.json(
      {
        success: false,
        error: `Screenshot failed: ${error.message}`,
        stack: error.stack,
      },
      { status: 500 },
    )
  }
}
