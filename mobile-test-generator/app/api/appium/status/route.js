import { NextResponse } from "next/server"

export async function GET() {
  try {
    const appiumHost = process.env.APPIUM_HOST || "localhost"
    const appiumPort = process.env.APPIUM_PORT || "4723"

    console.log(`🔍 Checking Appium server at ${appiumHost}:${appiumPort}`)

    // Check if Appium server is running
    const response = await fetch(`http://${appiumHost}:${appiumPort}/status`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(5000), // 5 second timeout
    })

    if (!response.ok) {
      throw new Error(`Appium server responded with status: ${response.status}`)
    }

    const data = await response.json()
    console.log("✅ Appium server status:", data)

    return NextResponse.json({
      success: true,
      running: data.value?.ready === true,
      status: data,
      host: appiumHost,
      port: appiumPort,
      message: data.value?.ready ? "Appium server is running" : "Appium server is not ready",
    })
  } catch (error) {
    console.error("❌ Appium status check failed:", error)

    // Check if it's a connection error
    if (error.name === "TypeError" || error.message.includes("fetch")) {
      return NextResponse.json({
        success: false,
        running: false,
        error: "Cannot connect to Appium server",
        message: "Appium server is not running. Please start it with: appium --port 4723",
        host: process.env.APPIUM_HOST || "localhost",
        port: process.env.APPIUM_PORT || "4723",
      })
    }

    return NextResponse.json({
      success: false,
      running: false,
      error: error.message,
      message: "Failed to check Appium server status",
    })
  }
}
