import { NextResponse } from "next/server"
import DockerTestRunner from "../../../../utils/dockerTestRunner.jsx"
import fs from "fs"
import path from "path"

export async function POST(request) {
  let tempFilePath = null

  try {
    const formData = await request.formData()
    const file = formData.get("file")
    const prompt = formData.get("prompt")

    if (!file) {
      return NextResponse.json({ success: false, error: "No file provided" }, { status: 400 })
    }

    if (!file.name.endsWith(".apk")) {
      return NextResponse.json(
        { success: false, error: "Only APK files are supported for Docker extraction" },
        { status: 400 },
      )
    }

    // Save uploaded file temporarily
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    tempFilePath = path.join("/tmp", `upload_${Date.now()}_${file.name}`)

    fs.writeFileSync(tempFilePath, buffer)

    // Initialize Docker test runner
    const dockerRunner = new DockerTestRunner()

    // Check if Docker is available
    const dockerAvailable = await dockerRunner.isDockerRunning()
    if (!dockerAvailable) {
      throw new Error("Docker is not running. Please start Docker Desktop and try again.")
    }

    // Start container
    const startResult = await dockerRunner.startContainer()
    if (!startResult.success) {
      throw new Error(`Failed to start Docker container: ${startResult.message}`)
    }

    // Extract UI structure
    const extractionResult = await dockerRunner.extractUIStructure(tempFilePath, "com.example.app")

    if (!extractionResult.success) {
      throw new Error(`UI extraction failed: ${extractionResult.message}`)
    }

    // Generate AI tests based on real UI structure
    const multiAIService = (await import("../../../../utils/multiAIService.jsx")).default
    const testResult = await multiAIService.generateTestsFromUIStructure(extractionResult.data, prompt)

    return NextResponse.json({
      success: true,
      ...testResult,
      extractionMethod: "docker_real_ui",
      uiStructure: extractionResult.data,
      dockerUsed: true,
    })
  } catch (error) {
    console.error("Docker extraction error:", error)
    return NextResponse.json(
      {
        success: false,
        error: error.message,
        dockerUsed: true,
      },
      { status: 500 },
    )
  } finally {
    // Cleanup temp file
    if (tempFilePath && fs.existsSync(tempFilePath)) {
      try {
        fs.unlinkSync(tempFilePath)
      } catch (e) {
        console.warn("Failed to cleanup temp file:", e.message)
      }
    }
  }
}
