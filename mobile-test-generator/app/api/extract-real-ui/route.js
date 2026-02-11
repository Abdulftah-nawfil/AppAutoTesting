import { NextResponse } from "next/server"
import { writeFile, unlink } from "fs/promises"
import path from "path"
import AppiumManager from "../../../utils/appiumManager"

export async function POST(request) {
  let tempFilePath = null
  const appiumManager = new AppiumManager()

  try {
    const data = await request.formData()
    const file = data.get("file")

    if (!file) {
      return NextResponse.json({ success: false, error: "No file uploaded" }, { status: 400 })
    }

    const fileName = file.name
    if (!fileName.endsWith(".apk")) {
      return NextResponse.json(
        { success: false, error: "Only APK files are supported for real UI extraction" },
        { status: 400 },
      )
    }

    // Save uploaded file
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    const timestamp = Date.now()
    const safeFileName = `${timestamp}_${fileName.replace(/[^a-zA-Z0-9.-]/g, "_")}`

    const uploadsDir = path.join(process.cwd(), "uploads")
    await require("fs/promises").mkdir(uploadsDir, { recursive: true })
    tempFilePath = path.join(uploadsDir, safeFileName)

    await writeFile(tempFilePath, buffer)
    console.log(`File saved: ${tempFilePath}`)

    // Step 1: Start Appium server
    console.log("Step 1: Starting Appium server...")
    await appiumManager.startAppiumServer()

    // Step 2: Check connected devices
    console.log("Step 2: Checking connected devices...")
    const devices = await appiumManager.getConnectedDevices()
    if (devices.length === 0) {
      throw new Error("No Android devices connected. Please connect a device or start an emulator.")
    }

    const device = devices[0]
    console.log(`Using device: ${device.id}`)

    // Step 3: Extract package info from APK
    console.log("Step 3: Extracting package info...")
    const packageInfo = await appiumManager.extractPackageInfo(tempFilePath)

    // Step 4: Install APK on device
    console.log("Step 4: Installing APK...")
    await appiumManager.installAPK(tempFilePath, device.id)

    // Step 5: Create WebDriver session and launch app
    console.log("Step 5: Creating WebDriver session...")
    const sessionResult = await appiumManager.createWebDriverSession(
      device.id,
      packageInfo.packageName,
      packageInfo.mainActivity,
    )

    // Step 6: Extract real UI structure
    console.log("Step 6: Extracting real UI structure...")
    const uiStructure = await appiumManager.extractRealUIStructure(sessionResult.driver)

    // Step 7: Save UI structure to JSON file
    console.log("Step 7: Saving UI structure...")
    const saveResult = await appiumManager.saveUIStructureToFile(uiStructure, fileName)

    // Step 8: Close WebDriver session
    await appiumManager.closeSession()

    // Clean up temp file
    await unlink(tempFilePath)

    return NextResponse.json({
      success: true,
      message: "Real UI structure extracted successfully",
      fileName,
      packageInfo,
      deviceInfo: device,
      uiStructure,
      uiStructureFile: saveResult.fileName,
      extractionMethod: "real-appium-extraction",
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("Real UI extraction error:", error)

    // Cleanup
    if (tempFilePath) {
      try {
        await unlink(tempFilePath)
      } catch (e) {
        console.error("Cleanup error:", e)
      }
    }

    await appiumManager.closeSession()

    return NextResponse.json(
      {
        success: false,
        error: `Real UI extraction failed: ${error.message}`,
        details: error.stack,
      },
      { status: 500 },
    )
  }
}
