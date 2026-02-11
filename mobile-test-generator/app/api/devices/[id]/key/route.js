import { NextResponse } from "next/server"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

export async function POST(request, { params }) {
  try {
    const { id: deviceId } = params
    const { keyCode } = await request.json()

    if (!deviceId) {
      return NextResponse.json({ success: false, error: "Device ID is required" }, { status: 400 })
    }

    if (!keyCode) {
      return NextResponse.json({ success: false, error: "Key code is required" }, { status: 400 })
    }

    console.log("🔑 Sending key to device:", { deviceId, keyCode })

    // Send key event to device
    const command = `adb -s ${deviceId} shell input keyevent ${keyCode}`

    console.log("🔑 Executing command:", command)
    await execAsync(command)

    console.log("✅ Key sent successfully")
    return NextResponse.json({
      success: true,
      keyCode,
      deviceId,
    })
  } catch (error) {
    console.error("❌ Key send error:", error)
    return NextResponse.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 },
    )
  }
}
