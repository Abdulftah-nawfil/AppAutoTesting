import { NextResponse } from "next/server"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

export async function POST(request) {
  try {
    const { deviceId, platform } = await request.json()

    if (!deviceId) {
      return NextResponse.json(
        {
          success: false,
          error: "Device ID is required",
        },
        { status: 400 },
      )
    }

    let elements = []
    let currentActivity = null

    if (platform === "Android") {
      const result = await extractAndroidUI(deviceId)
      elements = result.elements
      currentActivity = result.currentActivity
    } else if (platform === "iOS") {
      const result = await extractIOSUI(deviceId)
      elements = result.elements
      currentActivity = result.currentActivity
    }

    return NextResponse.json({
      success: true,
      elements,
      currentActivity,
      extractedAt: new Date().toISOString(),
    })
  } catch (error) {
    console.error("UI extraction error:", error)
    return NextResponse.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 },
    )
  }
}

async function extractAndroidUI(deviceId) {
  // Dump UI hierarchy using UIAutomator
  const { stdout } = await execAsync(
    `adb -s ${deviceId} shell uiautomator dump /sdcard/ui_dump.xml && adb -s ${deviceId} shell cat /sdcard/ui_dump.xml`,
  )

  // Get current activity
  const { stdout: activityStdout } = await execAsync(
    `adb -s ${deviceId} shell dumpsys window windows | grep -E 'mCurrentFocus|mFocusedApp'`,
  )
  const currentActivity = extractCurrentActivity(activityStdout)

  // Parse XML and extract elements
  const elements = parseAndroidXML(stdout)

  return { elements, currentActivity }
}

async function extractIOSUI(deviceId) {
  // Use xcrun simctl to get UI hierarchy
  const { stdout } = await execAsync(
    `xcrun simctl spawn ${deviceId} defaults read com.apple.UIKitCore AccessibilityAXElementTraversalOrder`,
  )

  // Get current app
  const { stdout: appStdout } = await execAsync(`xcrun simctl spawn ${deviceId} launchctl list | grep UIKitApplication`)
  const currentActivity = extractCurrentIOSApp(appStdout)

  // Parse iOS accessibility tree
  const elements = parseIOSAccessibility(stdout)

  return { elements, currentActivity }
}

function parseAndroidXML(xmlString) {
  const elements = []

  // Simple XML parsing - in production, use a proper XML parser
  const nodeRegex = /<node[^>]*>/g
  let match

  while ((match = nodeRegex.exec(xmlString)) !== null) {
    const nodeStr = match[0]

    const bounds = extractAttribute(nodeStr, "bounds")
    const resourceId = extractAttribute(nodeStr, "resource-id")
    const className = extractAttribute(nodeStr, "class")
    const text = extractAttribute(nodeStr, "text")
    const contentDesc = extractAttribute(nodeStr, "content-desc")
    const clickable = extractAttribute(nodeStr, "clickable") === "true"
    const editable = className?.includes("EditText") || false

    if (bounds && bounds !== "[0,0][0,0]") {
      const boundsMatch = bounds.match(/\[(\d+),(\d+)\]\[(\d+),(\d+)\]/)
      if (boundsMatch) {
        const x = Number.parseInt(boundsMatch[1])
        const y = Number.parseInt(boundsMatch[2])
        const x2 = Number.parseInt(boundsMatch[3])
        const y2 = Number.parseInt(boundsMatch[4])

        elements.push({
          id: resourceId || `element_${elements.length}`,
          type: className?.split(".").pop() || "View",
          text: text || "",
          resourceId,
          className,
          contentDesc,
          bounds: {
            x,
            y,
            width: x2 - x,
            height: y2 - y,
          },
          clickable,
          editable,
        })
      }
    }
  }

  return elements
}

function parseIOSAccessibility(accessibilityData) {
  // Parse iOS accessibility data
  // This is a simplified implementation
  const elements = []

  try {
    const lines = accessibilityData.split("\n")

    lines.forEach((line, index) => {
      if (line.includes("AXFrame") || line.includes("AXLabel")) {
        // Extract iOS UI elements from accessibility data
        // Implementation would be more complex in practice
        elements.push({
          id: `ios_element_${index}`,
          type: "UIElement",
          text: line.includes("AXLabel") ? extractIOSLabel(line) : "",
          bounds: extractIOSFrame(line),
          clickable: true,
          editable: line.includes("TextField"),
        })
      }
    })
  } catch (error) {
    console.error("Error parsing iOS accessibility data:", error)
  }

  return elements
}

function extractAttribute(nodeStr, attribute) {
  const regex = new RegExp(`${attribute}="([^"]*)"`)
  const match = nodeStr.match(regex)
  return match ? match[1] : null
}

function extractCurrentActivity(activityOutput) {
  const lines = activityOutput.split("\n")
  for (const line of lines) {
    if (line.includes("mCurrentFocus") || line.includes("mFocusedApp")) {
      const match = line.match(/\{[^}]*\s([^/\s}]+)/g)
      if (match && match.length > 0) {
        return match[0].replace(/[{}]/g, "").trim()
      }
    }
  }
  return null
}

function extractCurrentIOSApp(appOutput) {
  // Extract current iOS app from launchctl output
  const match = appOutput.match(/UIKitApplication:([^[]+)/)
  return match ? match[1].trim() : null
}

function extractIOSLabel(line) {
  const match = line.match(/AXLabel:\s*"([^"]*)"/)
  return match ? match[1] : ""
}

function extractIOSFrame(line) {
  const match = line.match(/AXFrame:\s*\{\{(\d+),\s*(\d+)\},\s*\{(\d+),\s*(\d+)\}\}/)
  if (match) {
    return {
      x: Number.parseInt(match[1]),
      y: Number.parseInt(match[2]),
      width: Number.parseInt(match[3]),
      height: Number.parseInt(match[4]),
    }
  }
  return { x: 0, y: 0, width: 0, height: 0 }
}
