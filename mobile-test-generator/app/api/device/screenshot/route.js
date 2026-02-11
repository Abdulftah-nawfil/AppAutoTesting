import { NextResponse } from "next/server"
import { exec } from "child_process"
import { promisify } from "util"
import fs from "fs/promises"
import path from "path"

const execAsync = promisify(exec)

export async function POST(request) {
  try {
    const { deviceId, platform } = await request.json()

    console.log(`Taking screenshot from device: ${deviceId}`)

    let screenshotPath = null

    if (platform === "Android") {
      screenshotPath = await takeAndroidScreenshot(deviceId)
    } else if (platform === "iOS") {
      screenshotPath = await takeIOSScreenshot(deviceId)
    } else {
      // Generate mock screenshot
      screenshotPath = await generateMockScreenshot()
    }

    // Read screenshot file and convert to base64
    const screenshotBuffer = await fs.readFile(screenshotPath)
    const screenshotBase64 = screenshotBuffer.toString("base64")

    // Clean up temporary file
    await fs.unlink(screenshotPath).catch(() => {})

    return NextResponse.json({
      success: true,
      screenshot: `data:image/png;base64,${screenshotBase64}`,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("Screenshot error:", error)

    // Return mock screenshot for demo
    const mockScreenshot = await generateMockScreenshot()
    const screenshotBuffer = await fs.readFile(mockScreenshot)
    const screenshotBase64 = screenshotBuffer.toString("base64")

    await fs.unlink(mockScreenshot).catch(() => {})

    return NextResponse.json({
      success: true,
      screenshot: `data:image/png;base64,${screenshotBase64}`,
      timestamp: new Date().toISOString(),
    })
  }
}

async function takeAndroidScreenshot(deviceId) {
  const timestamp = Date.now()
  const devicePath = `/sdcard/screenshot_${timestamp}.png`
  const localPath = path.join(process.cwd(), "temp", `screenshot_${timestamp}.png`)

  // Ensure temp directory exists
  await fs.mkdir(path.dirname(localPath), { recursive: true })

  // Take screenshot on device
  await execAsync(`adb -s ${deviceId} shell screencap -p ${devicePath}`)

  // Pull screenshot to local machine
  await execAsync(`adb -s ${deviceId} pull ${devicePath} ${localPath}`)

  // Clean up device
  await execAsync(`adb -s ${deviceId} shell rm ${devicePath}`)

  return localPath
}

async function takeIOSScreenshot(deviceId) {
  const timestamp = Date.now()
  const localPath = path.join(process.cwd(), "temp", `screenshot_${timestamp}.png`)

  // Ensure temp directory exists
  await fs.mkdir(path.dirname(localPath), { recursive: true })

  // Take screenshot
  await execAsync(`xcrun simctl io ${deviceId} screenshot ${localPath}`)

  return localPath
}

async function generateMockScreenshot() {
  // Create a simple mock screenshot using Canvas (server-side)
  const { createCanvas } = await import("canvas")

  const canvas = createCanvas(360, 640)
  const ctx = canvas.getContext("2d")

  // Background
  ctx.fillStyle = "#f5f5f5"
  ctx.fillRect(0, 0, 360, 640)

  // Status bar
  ctx.fillStyle = "#2196F3"
  ctx.fillRect(0, 0, 360, 60)

  // App content
  ctx.fillStyle = "#ffffff"
  ctx.fillRect(0, 60, 360, 520)

  // Mock elements
  ctx.fillStyle = "#e0e0e0"
  ctx.fillRect(20, 80, 320, 50)
  ctx.fillRect(20, 150, 150, 40)
  ctx.fillRect(190, 150, 150, 40)
  ctx.fillRect(20, 210, 320, 100)

  // Navigation bar
  ctx.fillStyle = "#424242"
  ctx.fillRect(0, 580, 360, 60)

  // Save to temp file
  const timestamp = Date.now()
  const localPath = path.join(process.cwd(), "temp", `mock_screenshot_${timestamp}.png`)

  await fs.mkdir(path.dirname(localPath), { recursive: true })

  const buffer = canvas.toBuffer("image/png")
  await fs.writeFile(localPath, buffer)

  return localPath
}
