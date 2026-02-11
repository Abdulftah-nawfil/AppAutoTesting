import { NextResponse } from "next/server"
import { exec } from "child_process"
import { promisify } from "util"
import fs from "fs"
import path from "path"
import { parseStringPromise } from "xml2js"

const execAsync = promisify(exec)

export async function GET(request, { params }) {
  try {
    const { id: deviceId } = params

    if (!deviceId) {
      return NextResponse.json({ success: false, error: "Device ID is required" }, { status: 400 })
    }

    console.log("🔍 Extracting UI hierarchy for device:", deviceId)

    // Create temp directory
    const tempDir = path.join(process.cwd(), "temp")
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true })
    }

    const hierarchyPath = path.join(tempDir, `hierarchy_${deviceId}_${Date.now()}.xml`)
    const deviceHierarchyPath = "/sdcard/hierarchy.xml"

    try {
      // Dump UI hierarchy
      console.log("🔍 Dumping UI hierarchy...")
      await execAsync(`adb -s ${deviceId} shell uiautomator dump ${deviceHierarchyPath}`)

      // Pull hierarchy file
      await execAsync(`adb -s ${deviceId} pull ${deviceHierarchyPath} "${hierarchyPath}"`)

      // Clean up device file
      await execAsync(`adb -s ${deviceId} shell rm ${deviceHierarchyPath}`).catch(() => {})

      if (!fs.existsSync(hierarchyPath)) {
        throw new Error("Hierarchy file not found after pull")
      }

      // Read and parse XML
      const xmlContent = fs.readFileSync(hierarchyPath, "utf8")
      fs.unlinkSync(hierarchyPath) // Clean up

      const parsedXml = await parseStringPromise(xmlContent)
      const elements = extractElements(parsedXml)

      console.log(`✅ UI hierarchy extracted: ${elements.length} elements found`)

      return NextResponse.json({
        success: true,
        hierarchy: {
          elements: elements,
          totalElements: elements.length,
          extractedAt: new Date().toISOString(),
        },
      })
    } catch (error) {
      console.error("❌ UI hierarchy extraction failed:", error)
      return NextResponse.json({
        success: false,
        error: `UI hierarchy extraction failed: ${error.message}`,
      })
    }
  } catch (error) {
    console.error("❌ Hierarchy extraction error:", error)
    return NextResponse.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 },
    )
  }
}

// Extract elements from parsed XML
function extractElements(xmlObj, elements = [], parent = null) {
  if (!xmlObj) return elements

  function traverse(node, parentBounds = null) {
    if (node.$ && node.$.bounds) {
      // Parse bounds string like "[0,0][1080,1920]"
      const boundsMatch = node.$.bounds.match(/\[(\d+),(\d+)\]\[(\d+),(\d+)\]/)
      if (boundsMatch) {
        const bounds = {
          left: Number.parseInt(boundsMatch[1]),
          top: Number.parseInt(boundsMatch[2]),
          right: Number.parseInt(boundsMatch[3]),
          bottom: Number.parseInt(boundsMatch[4]),
        }

        // Only include elements with valid bounds
        if (bounds.right > bounds.left && bounds.bottom > bounds.top) {
          const element = {
            className: node.$.class || "",
            text: node.$.text || "",
            resourceId: node.$["resource-id"] || "",
            contentDesc: node.$["content-desc"] || "",
            clickable: node.$.clickable === "true",
            enabled: node.$.enabled === "true",
            focusable: node.$.focusable === "true",
            bounds: bounds,
            package: node.$.package || "",
            checkable: node.$.checkable === "true",
            checked: node.$.checked === "true",
            scrollable: node.$.scrollable === "true",
            password: node.$.password === "true",
            // Add selector generation 
            selectors: generateElementSelectors(node.$, bounds),
            xpath: generateXPath(node, elements.length),
            index: elements.length,
          }

          elements.push(element)
        }
      }
    }

    // Recursively process child nodes
    if (node.node && Array.isArray(node.node)) {
      node.node.forEach((child) => traverse(child, node.$ ? node.$.bounds : null))
    }
  }

  // Start traversal from root
  if (xmlObj.hierarchy && xmlObj.hierarchy.node) {
    if (Array.isArray(xmlObj.hierarchy.node)) {
      xmlObj.hierarchy.node.forEach((node) => traverse(node))
    } else {
      traverse(xmlObj.hierarchy.node)
    }
  }

  return elements
}

// Generate multiple selector strategies for an element
function generateElementSelectors(attributes, bounds) {
  const selectors = {}

  // Resource ID selector (most reliable)
  if (attributes["resource-id"]) {
    selectors.resourceId = attributes["resource-id"]
    selectors.androidUIAutomator = `new UiSelector().resourceId("${attributes["resource-id"]}")`
  }

  // Text selector
  if (attributes.text && attributes.text.trim()) {
    selectors.text = attributes.text.trim()
    selectors.androidUIAutomator = selectors.androidUIAutomator || `new UiSelector().text("${attributes.text.trim()}")`
  }

  // Content description selector
  if (attributes["content-desc"]) {
    selectors.contentDesc = attributes["content-desc"]
    selectors.accessibilityId = attributes["content-desc"]
    selectors.androidUIAutomator =
      selectors.androidUIAutomator || `new UiSelector().description("${attributes["content-desc"]}")`
  }

  // Class name selector
  if (attributes.class) {
    selectors.className = attributes.class
    selectors.androidUIAutomator = selectors.androidUIAutomator || `new UiSelector().className("${attributes.class}")`
  }

  // Bounds-based selector (fallback)
  if (bounds) {
    selectors.bounds = bounds
    selectors.coordinates = {
      x: Math.floor((bounds.left + bounds.right) / 2),
      y: Math.floor((bounds.top + bounds.bottom) / 2),
    }
  }

  return selectors
}

// Generate XPath for an element
function generateXPath(node, index) {
  const attributes = node.$
  let xpath = `//*`

  const conditions = []

  // Add resource-id condition (most reliable)
  if (attributes["resource-id"]) {
    conditions.push(`@resource-id="${attributes["resource-id"]}"`)
  }

  // Add text condition
  if (attributes.text && attributes.text.trim()) {
    conditions.push(`@text="${attributes.text.trim()}"`)
  }

  // Add content-desc condition
  if (attributes["content-desc"]) {
    conditions.push(`@content-desc="${attributes["content-desc"]}"`)
  }

  // Add class condition
  if (attributes.class) {
    conditions.push(`@class="${attributes.class}"`)
  }

  // Add clickable condition if relevant
  if (attributes.clickable === "true") {
    conditions.push(`@clickable="true"`)
  }

  if (conditions.length > 0) {
    xpath += `[${conditions.join(" and ")}]`
  } else {
    // Fallback to index-based XPath
    xpath += `[${index + 1}]`
  }

  return xpath
}
