import { NextResponse } from "next/server"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

export async function POST(request) {
  try {
    const { deviceId, action, element, value, platform } = await request.json()

    if (!deviceId || !action || !element) {
      return NextResponse.json(
        {
          success: false,
          error: "Device ID, action, and element are required",
        },
        { status: 400 },
      )
    }

    let result

    if (platform === "Android") {
      result = await performAndroidInteraction(deviceId, action, element, value)
    } else if (platform === "iOS") {
      result = await performIOSInteraction(deviceId, action, element, value)
    } else {
      throw new Error("Unsupported platform")
    }

    return NextResponse.json({
      success: true,
      result,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("Interaction error:", error)
    return NextResponse.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 },
    )
  }
}

async function performAndroidInteraction(deviceId, action, element, value) {
  const { bounds, resourceId, text } = element

  switch (action) {
    case "tap":
      const centerX = bounds.x + bounds.width / 2
      const centerY = bounds.y + bounds.height / 2
      await execAsync(`adb -s ${deviceId} shell input tap ${centerX} ${centerY}`)
      return { action: "tap", coordinates: { x: centerX, y: centerY } }

    case "input":
      // Clear existing text first
      if (resourceId) {
        await execAsync(`adb -s ${deviceId} shell input keyevent KEYCODE_CTRL_A`)
        await execAsync(`adb -s ${deviceId} shell input keyevent KEYCODE_DEL`)
      }
      // Input new text
      const escapedValue = value.replace(/['"]/g, '\\"')
      await execAsync(`adb -s ${deviceId} shell input text "${escapedValue}"`)
      return { action: "input", value }

    case "swipe":
      const startX = bounds.x + bounds.width / 2
      const startY = bounds.y + bounds.height / 2
      const endX = startX + 200 // Swipe right by default
      const endY = startY
      await execAsync(`adb -s ${deviceId} shell input swipe ${startX} ${startY} ${endX} ${endY}`)
      return { action: "swipe", from: { x: startX, y: startY }, to: { x: endX, y: endY } }

    case "wait":
      const waitTime = Number.parseInt(value) || 1000
      await new Promise((resolve) => setTimeout(resolve, waitTime))
      return { action: "wait", duration: waitTime }

    default:
      throw new Error(`Unsupported action: ${action}`)
  }
}

async function performIOSInteraction(deviceId, action, element, value) {
  const { bounds, text } = element

  switch (action) {
    case "tap":
      const centerX = bounds.x + bounds.width / 2
      const centerY = bounds.y + bounds.height / 2
      await execAsync(`xcrun simctl io ${deviceId} tap ${centerX} ${centerY}`)
      return { action: "tap", coordinates: { x: centerX, y: centerY } }

    case "input":
      // For iOS, we'll use text input through simctl
      await execAsync(`xcrun simctl io ${deviceId} text "${value}"`)
      return { action: "input", value }

    case "swipe":
      const startX = bounds.x + bounds.width / 2
      const startY = bounds.y + bounds.height / 2
      const endX = startX + 200
      const endY = startY
      await execAsync(`xcrun simctl io ${deviceId} swipe ${startX} ${startY} ${endX} ${endY}`)
      return { action: "swipe", from: { x: startX, y: startY }, to: { x: endX, y: endY } }

    case "wait":
      const waitTime = Number.parseInt(value) || 1000
      await new Promise((resolve) => setTimeout(resolve, waitTime))
      return { action: "wait", duration: waitTime }

    default:
      throw new Error(`Unsupported action: ${action}`)
  }
}
