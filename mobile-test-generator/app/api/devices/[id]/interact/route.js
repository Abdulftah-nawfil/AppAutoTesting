import { NextResponse } from "next/server"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

export async function POST(request, { params }) {
  try {
    const { id: deviceId } = params
    const { action, element, value } = await request.json()

    if (!deviceId) {
      return NextResponse.json({ success: false, error: "Device ID is required" }, { status: 400 })
    }

    if (!action || !element) {
      return NextResponse.json({ success: false, error: "Action and element are required" }, { status: 400 })
    }

    console.log("🎯 Interacting with element:", {
      action,
      elementText: element.text || element.resourceId,
      availableSelectors: {
        xpath: !!element.xpath,
        resourceId: !!element.resourceId,
        text: !!element.text,
        coordinates: !!element.bounds,
      },
    })

    let command = ""
    let selectorUsed = ""

    switch (action) {
      case "tap":
        const tapResult = await executeTapWithWorkingPriority(deviceId, element)
        command = tapResult.command
        selectorUsed = tapResult.selectorUsed
        break

      case "type":
      case "input":
        if (!value) {
          throw new Error("Value is required for type action")
        }

        // First tap to focus using working priority
        const focusResult = await executeTapWithWorkingPriority(deviceId, element)
        console.log(`🎯 Focused element using: ${focusResult.selectorUsed}`)

        // Execute the focus tap
        if (focusResult.command) {
          await execAsync(focusResult.command)
          await new Promise((resolve) => setTimeout(resolve, 500)) // Wait for focus
        }

        // Clear existing text and input new text
        await execAsync(`adb -s ${deviceId} shell input keyevent KEYCODE_CTRL_A`).catch(() => {})
        await execAsync(`adb -s ${deviceId} shell input keyevent KEYCODE_DEL`).catch(() => {})

        // Input new text
        const escapedText = value.replace(/['"\\]/g, "\\$&").replace(/\s/g, "%s")
        command = `adb -s ${deviceId} shell input text "${escapedText}"`
        selectorUsed = `Text input after ${focusResult.selectorUsed}`
        break

      case "swipe":
        if (element.bounds) {
          const startX = Math.floor((element.bounds.left + element.bounds.right) / 2)
          const startY = Math.floor((element.bounds.top + element.bounds.bottom) / 2)
          const endX = startX + (value?.deltaX || 0)
          const endY = startY + (value?.deltaY || -200) // Default upward swipe
          command = `adb -s ${deviceId} shell input swipe ${startX} ${startY} ${endX} ${endY}`
          selectorUsed = "Coordinates (swipe)"
        } else {
          throw new Error("Element bounds not available for swipe action")
        }
        break

      case "longpress":
        if (element.bounds) {
          const centerX = Math.floor((element.bounds.left + element.bounds.right) / 2)
          const centerY = Math.floor((element.bounds.top + element.bounds.bottom) / 2)
          command = `adb -s ${deviceId} shell input swipe ${centerX} ${centerY} ${centerX} ${centerY} 1000`
          selectorUsed = "Coordinates (longpress)"
        } else {
          throw new Error("Element bounds not available for longpress action")
        }
        break

      case "back":
        command = `adb -s ${deviceId} shell input keyevent KEYCODE_BACK`
        selectorUsed = "System key"
        break

      case "home":
        command = `adb -s ${deviceId} shell input keyevent KEYCODE_HOME`
        selectorUsed = "System key"
        break

      case "menu":
        command = `adb -s ${deviceId} shell input keyevent KEYCODE_MENU`
        selectorUsed = "System key"
        break

      default:
        throw new Error(`Unsupported action: ${action}`)
    }

    if (command) {
      console.log("🎯 Executing command:", command)
      console.log("📍 Selector used:", selectorUsed)

      const { stdout, stderr } = await execAsync(command)

      if (stderr && !stderr.includes("Warning")) {
        console.warn("⚠️ Command stderr:", stderr)
      }

      console.log("✅ Command executed successfully")

      // Wait a moment for the action to take effect
      await new Promise((resolve) => setTimeout(resolve, 500))
    }

    console.log("✅ Interaction completed successfully")
    return NextResponse.json({
      success: true,
      action,
      selectorUsed,
      element: {
        text: element.text,
        resourceId: element.resourceId,
        className: element.className,
        xpath: element.xpath,
      },
    })
  } catch (error) {
    console.error("❌ Interaction error:", error)
    return NextResponse.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 },
    )
  }
}

// Execute tap with working priority: XPath → Resource ID → Text → Coordinates
async function executeTapWithWorkingPriority(deviceId, element) {
  console.log("🎯 Starting tap with priority: XPath → Resource ID → Text → Coordinates")

  // Priority 1: XPath (convert to coordinates using current UI hierarchy)
  if (element.xpath) {
    console.log("🎯 Priority 1: Trying XPath selector:", element.xpath)
    try {
      const coordinates = await findElementCoordinatesByXPath(deviceId, element)
      if (coordinates) {
        const command = `adb -s ${deviceId} shell input tap ${coordinates.x} ${coordinates.y}`
        console.log("✅ XPath converted to coordinates:", coordinates)
        return {
          command,
          selectorUsed: "XPath (converted to coordinates)",
        }
      }
    } catch (error) {
      console.log("❌ XPath selector failed:", error.message)
    }
  }

  // Priority 2: Resource ID (find in current hierarchy and get coordinates)
  if (element.resourceId) {
    console.log("🎯 Priority 2: Trying Resource ID:", element.resourceId)
    try {
      const coordinates = await findElementCoordinatesByResourceId(deviceId, element.resourceId)
      if (coordinates) {
        const command = `adb -s ${deviceId} shell input tap ${coordinates.x} ${coordinates.y}`
        console.log("✅ Resource ID found at coordinates:", coordinates)
        return {
          command,
          selectorUsed: "Resource ID (converted to coordinates)",
        }
      }
    } catch (error) {
      console.log("❌ Resource ID selector failed:", error.message)
    }
  }

  // Priority 3: Text (find in current hierarchy and get coordinates)
  if (element.text && element.text.trim()) {
    console.log("🎯 Priority 3: Trying Text selector:", element.text)
    try {
      const coordinates = await findElementCoordinatesByText(deviceId, element.text.trim())
      if (coordinates) {
        const command = `adb -s ${deviceId} shell input tap ${coordinates.x} ${coordinates.y}`
        console.log("✅ Text found at coordinates:", coordinates)
        return {
          command,
          selectorUsed: "Text (converted to coordinates)",
        }
      }
    } catch (error) {
      console.log("❌ Text selector failed:", error.message)
    }
  }

  // Priority 4: Coordinates (direct fallback)
  if (element.bounds) {
    console.log("🎯 Priority 4: Using direct coordinates")
    const centerX = Math.floor((element.bounds.left + element.bounds.right) / 2)
    const centerY = Math.floor((element.bounds.top + element.bounds.bottom) / 2)
    const command = `adb -s ${deviceId} shell input tap ${centerX} ${centerY}`
    console.log("✅ Using direct coordinates:", { x: centerX, y: centerY })
    return {
      command,
      selectorUsed: "Direct Coordinates",
    }
  }

  throw new Error("No valid selector found for element interaction")
}

// Helper function to find element coordinates by XPath (simplified approach)
async function findElementCoordinatesByXPath(deviceId, element) {
  // For now, we'll use the element's stored bounds if available
  // In a full implementation, we'd parse the XPath and find the element in current hierarchy
  if (element.bounds) {
    return {
      x: Math.floor((element.bounds.left + element.bounds.right) / 2),
      y: Math.floor((element.bounds.top + element.bounds.bottom) / 2),
    }
  }
  return null
}

// Helper function to find element coordinates by Resource ID
async function findElementCoordinatesByResourceId(deviceId, resourceId) {
  try {
    console.log("🔍 Searching for Resource ID in current UI hierarchy:", resourceId)

    // Get current UI hierarchy
    const response = await fetch(`http://localhost:3000/api/devices/${deviceId}/hierarchy`)
    if (!response.ok) {
      throw new Error("Failed to get UI hierarchy")
    }

    const data = await response.json()
    if (!data.success || !data.hierarchy?.elements) {
      throw new Error("No UI hierarchy available")
    }

    // Find element with matching resource ID
    const matchingElement = data.hierarchy.elements.find((el) => el.resourceId === resourceId)
    if (matchingElement && matchingElement.bounds) {
      const coordinates = {
        x: Math.floor((matchingElement.bounds.left + matchingElement.bounds.right) / 2),
        y: Math.floor((matchingElement.bounds.top + matchingElement.bounds.bottom) / 2),
      }
      console.log("✅ Found Resource ID at coordinates:", coordinates)
      return coordinates
    }

    console.log("❌ Resource ID not found in current hierarchy")
    return null
  } catch (error) {
    console.log("❌ Error finding Resource ID:", error.message)
    return null
  }
}

// Helper function to find element coordinates by Text
async function findElementCoordinatesByText(deviceId, text) {
  try {
    console.log("🔍 Searching for Text in current UI hierarchy:", text)

    // Get current UI hierarchy
    const response = await fetch(`http://localhost:3000/api/devices/${deviceId}/hierarchy`)
    if (!response.ok) {
      throw new Error("Failed to get UI hierarchy")
    }

    const data = await response.json()
    if (!data.success || !data.hierarchy?.elements) {
      throw new Error("No UI hierarchy available")
    }

    // Find element with matching text
    const matchingElement = data.hierarchy.elements.find((el) => el.text && el.text.trim() === text.trim())
    if (matchingElement && matchingElement.bounds) {
      const coordinates = {
        x: Math.floor((matchingElement.bounds.left + matchingElement.bounds.right) / 2),
        y: Math.floor((matchingElement.bounds.top + matchingElement.bounds.bottom) / 2),
      }
      console.log("✅ Found Text at coordinates:", coordinates)
      return coordinates
    }

    console.log("❌ Text not found in current hierarchy")
    return null
  } catch (error) {
    console.log("❌ Error finding Text:", error.message)
    return null
  }
}
