import { NextResponse } from "next/server"
import { writeFile, unlink } from "fs/promises"
import path from "path"
import SmartUIExtractor from "../../../utils/smartUIExtractor"

export async function POST(request) {
  let tempFilePath = null
  const uiExtractor = new SmartUIExtractor()

  try {
    const data = await request.formData()
    const file = data.get("file")
    const userPrompt = data.get("userPrompt")

    if (!file) {
      return NextResponse.json({ success: false, error: "No file uploaded" }, { status: 400 })
    }

    const fileName = file.name
    if (!fileName.endsWith(".apk") && !fileName.endsWith(".ipa")) {
      return NextResponse.json({ success: false, error: "Only APK and IPA files are supported" }, { status: 400 })
    }

    // Save uploaded file temporarily
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    const timestamp = Date.now()
    const safeFileName = `${timestamp}_${fileName.replace(/[^a-zA-Z0-9.-]/g, "_")}`

    const uploadsDir = path.join(process.cwd(), "uploads")
    await require("fs/promises").mkdir(uploadsDir, { recursive: true })
    tempFilePath = path.join(uploadsDir, safeFileName)

    await writeFile(tempFilePath, buffer)
    console.log(`File saved temporarily: ${tempFilePath}`)

    // Extract UI structure using custom pipeline
    console.log("Starting custom UI extraction pipeline...")
    const extractedData = await uiExtractor.extractUIStructure(tempFilePath, fileName, userPrompt)

    // Clean up temp file
    await unlink(tempFilePath)
    tempFilePath = null

    return NextResponse.json({
      success: true,
      message: "UI structure extracted successfully using custom pipeline",
      ...extractedData,
      processingTime: new Date().toISOString(),
    })
  } catch (error) {
    console.error("Pipeline extraction error:", error)

    // Cleanup temp file if it exists
    if (tempFilePath) {
      try {
        await unlink(tempFilePath)
      } catch (e) {
        console.error("Cleanup error:", e)
      }
    }

    return NextResponse.json(
      {
        success: false,
        error: `UI extraction pipeline failed: ${error.message}`,
        details: error.stack,
      },
      { status: 500 },
    )
  }
}
