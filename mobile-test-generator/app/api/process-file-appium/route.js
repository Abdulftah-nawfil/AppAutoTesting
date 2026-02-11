import { NextResponse } from "next/server"
import { writeFile, unlink } from "fs/promises"
import path from "path"
import AppiumUIExtractor from "../../../utils/appiumUIExtractor"
import fs from "fs/promises"

export async function POST(request) {
  let tempFilePath = null

  try {
    const data = await request.formData()
    const file = data.get("file")

    if (!file) {
      return NextResponse.json(
        {
          success: false,
          error: "No file uploaded",
        },
        { status: 400 },
      )
    }

    // Validate file type
    const fileName = file.name
    if (!fileName.endsWith(".apk")) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid file type. Only .apk files are supported for local Appium extraction.",
        },
        { status: 400 },
      )
    }

    // Validate file size (max 100MB)
    if (file.size > 100 * 1024 * 1024) {
      return NextResponse.json(
        {
          success: false,
          error: "File too large. Maximum size is 100MB.",
        },
        { status: 400 },
      )
    }

    // Convert file to buffer
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)

    // Create safe filename with timestamp
    const timestamp = Date.now()
    const safeFileName = `${timestamp}_${fileName.replace(/[^a-zA-Z0-9.-]/g, "_")}`

    // Ensure uploads directory exists
    const uploadsDir = path.join(process.cwd(), "uploads")
    await fs.mkdir(uploadsDir, { recursive: true })

    tempFilePath = path.join(uploadsDir, safeFileName)

    console.log(`Saving file to: ${tempFilePath}`)

    // Save file
    await writeFile(tempFilePath, buffer)
    console.log(`File saved successfully: ${tempFilePath}`)

    // Process the file with local Appium UI Extractor
    const extractor = new AppiumUIExtractor()

    // Check if Appium is available
    const appiumAvailable = await extractor.checkAppiumStatus()
    if (!appiumAvailable) {
      // Try to start Appium
      try {
        await extractor.startLocalAppium()
      } catch (error) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Appium server is not running and could not be started. Please start Appium manually: 'appium --port 4723'",
            details: error.message,
          },
          { status: 500 },
        )
      }
    }

    // Check for connected devices
    const connectedDevices = await extractor.getConnectedDevices()
    if (connectedDevices.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "No Android devices or emulators connected. Please connect a device or start an emulator.",
          suggestion: "Run 'adb devices' to check connected devices",
        },
        { status: 400 },
      )
    }

    // Extract package name (simplified)
    const packageName = extractPackageNameFromFilename(fileName)

    // Extract UI data using local Appium
    const extractedData = await extractor.extractUIFromApp(tempFilePath, fileName, packageName)

    // Generate test cases based on extracted UI data
    const testCases = extractor.generateTestCasesFromUIData(extractedData)

    return NextResponse.json({
      success: true,
      fileName: fileName,
      fileSize: buffer.length,
      extractedData,
      testCases,
      connectedDevices,
      extractionMethod: "local-appium",
      message: `Successfully processed ${fileName} with local Appium and generated ${testCases.length} test cases`,
    })
  } catch (error) {
    console.error("Local Appium file processing error:", error)

    // Clean up temp file on error
    if (tempFilePath) {
      try {
        await unlink(tempFilePath)
      } catch (cleanupError) {
        console.error("Error cleaning up temp file:", cleanupError)
      }
    }

    return NextResponse.json(
      {
        success: false,
        error: `Failed to process file with local Appium: ${error.message}`,
        details: error.stack,
      },
      { status: 500 },
    )
  }
}

function extractPackageNameFromFilename(fileName) {
  // Simple extraction from filename
  const match = fileName.match(/([a-z]+(?:\.[a-z]+)*)/i)
  return match ? match[1] : "com.example.app"
}
