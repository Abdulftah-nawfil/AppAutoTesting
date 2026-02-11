import { NextResponse } from "next/server"
import { writeFile } from "fs/promises"
import path from "path"
import RealFileProcessor from "../../../utils/realFileProcessor"

export async function POST(request) {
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
    if (!fileName.endsWith(".apk") && !fileName.endsWith(".ipa")) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid file type. Only .apk and .ipa files are supported.",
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

    // Create uploads directory if it doesn't exist
    const uploadsDir = path.join(process.cwd(), "uploads")

    // Save file with timestamp to avoid conflicts
    const timestamp = Date.now()
    const safeFileName = `${timestamp}_${fileName.replace(/[^a-zA-Z0-9.-]/g, "_")}`
    const filePath = path.join(uploadsDir, safeFileName)

    await writeFile(filePath, buffer)

    // Process the file
    const processor = new RealFileProcessor()
    const extractedData = await processor.processFile(filePath, fileName)

    // Generate test cases based on extracted structure
    const testCases = processor.generateTestCasesFromRealStructure(extractedData)

    // Clean up uploaded file after processing (optional)
    // await fs.unlink(filePath)

    return NextResponse.json({
      success: true,
      fileName: fileName,
      fileSize: buffer.length,
      extractedData,
      testCases,
      message: `Successfully processed ${fileName} and generated ${testCases.length} test cases`,
    })
  } catch (error) {
    console.error("File processing error:", error)
    return NextResponse.json(
      {
        success: false,
        error: `Failed to process file: ${error.message}`,
      },
      { status: 500 },
    )
  }
}
