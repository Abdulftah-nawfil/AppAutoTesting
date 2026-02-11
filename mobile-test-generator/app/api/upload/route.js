import { NextResponse } from "next/server"
import { writeFile, mkdir } from "fs/promises"
import { join } from "path"
import { existsSync } from "fs"
import prisma from "../../../lib/database.js"

export async function POST(request) {
  try {
    const formData = await request.formData()
    const file = formData.get("file")
    const projectId = formData.get("projectId")

    console.log("Upload request:", { fileName: file?.name, projectId, fileSize: file?.size })

    if (!file) {
      return NextResponse.json({ success: false, error: "No file uploaded" }, { status: 400 })
    }

    if (!projectId) {
      return NextResponse.json({ success: false, error: "Project ID is required" }, { status: 400 })
    }

    // Validate file type
    const allowedTypes = [".apk", ".ipa"]
    const fileExtension = file.name.toLowerCase().substring(file.name.lastIndexOf("."))

    if (!allowedTypes.includes(fileExtension)) {
      return NextResponse.json(
        { success: false, error: "Invalid file type. Only APK and IPA files are allowed." },
        { status: 400 },
      )
    }

    // Verify project exists
    const project = await prisma.project.findUnique({
      where: { id: projectId },
    })

    if (!project) {
      return NextResponse.json({ success: false, error: "Project not found" }, { status: 404 })
    }

    // Create upload directory
    const uploadDir = join(process.cwd(), "uploads", projectId)
    if (!existsSync(uploadDir)) {
      await mkdir(uploadDir, { recursive: true })
    }

    // Save file
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    const timestamp = Date.now()
    const fileName = `${timestamp}_${file.name}`
    const filePath = join(uploadDir, fileName)
    await writeFile(filePath, buffer)

    console.log("File saved to:", filePath)

    // Determine platform
    const platform = fileExtension === ".apk" ? "android" : "ios"
    const appName = file.name.replace(fileExtension, "")

    // Save to database
    const app = await prisma.app.create({
      data: {
        name: appName,
        fileName: fileName,
        originalName: file.name,
        filePath: filePath,
        fileSize: buffer.length,
        platform: platform,
        projectId: projectId,
      },
    })

    console.log("App created in database:", app.id)

    return NextResponse.json({
      success: true,
      message: "File uploaded successfully",
      app: app,
    })
  } catch (error) {
    console.error("Upload error:", error)
    return NextResponse.json({ success: false, error: "Failed to upload file: " + error.message }, { status: 500 })
  }
}
