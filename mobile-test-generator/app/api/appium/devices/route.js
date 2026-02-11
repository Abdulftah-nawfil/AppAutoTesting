import { NextResponse } from "next/server"
import AppiumManager from "../../../../lib/appium.js"

export async function GET() {
  try {
    const appiumManager = new AppiumManager()
    const devices = await appiumManager.getDevices()

    return NextResponse.json({
      success: true,
      devices,
      count: devices.length,
    })
  } catch (error) {
    console.error("Error getting devices:", error)
    return NextResponse.json(
      {
        success: false,
        error: "Failed to get devices",
        devices: [],
        count: 0,
      },
      { status: 500 },
    )
  }
}
