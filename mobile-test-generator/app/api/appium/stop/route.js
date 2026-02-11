import { NextResponse } from "next/server"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

export async function POST() {
  try {
    // Kill any process running on port 4723
    await execAsync("pkill -f 'appium.*4723' || true")

    return NextResponse.json({
      success: true,
      message: "Appium server stopped successfully",
      status: "stopped",
    })
  } catch (error) {
    console.error("Error stopping Appium server:", error)
    return NextResponse.json({
      success: false,
      error: "Failed to stop Appium server: " + error.message,
    })
  }
}
