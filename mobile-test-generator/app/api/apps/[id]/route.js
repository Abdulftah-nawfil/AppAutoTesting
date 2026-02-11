import { NextResponse } from "next/server"
import { unlink } from "fs/promises"
import prisma from "../../../../lib/database.js"

export async function DELETE(request, { params }) {
  try {
    const { id } = params

    // Find the app
    const app = await prisma.app.findUnique({
      where: { id },
    })

    if (!app) {
      return NextResponse.json({ success: false, error: "App not found" }, { status: 404 })
    }

    // Delete the file
    try {
      await unlink(app.filePath)
    } catch (error) {
      console.log("File already deleted or not found:", error.message)
    }

    // Delete from database
    await prisma.app.delete({
      where: { id },
    })

    return NextResponse.json({ success: true, message: "App deleted successfully" })
  } catch (error) {
    console.error("Delete error:", error)
    return NextResponse.json({ success: false, error: "Failed to delete app" }, { status: 500 })
  }
}
