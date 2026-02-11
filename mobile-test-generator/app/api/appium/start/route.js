import { NextResponse } from "next/server"
import { spawn } from "child_process"

let appiumProcess = null

export async function POST() {
  try {
    // Check if already running
    try {
      const response = await fetch("http://localhost:4723/status", {
        signal: AbortSignal.timeout(3000),
      })
      if (response.ok) {
        return NextResponse.json({
          success: true,
          message: "Appium server is already running",
          status: "running",
        })
      }
    } catch (error) {
      // Server not running, continue to start it
    }

    // Start Appium server
    appiumProcess = spawn("appium", ["--port", "4723", "--allow-cors"], {
      stdio: "pipe",
      detached: false,
    })

    return new Promise((resolve) => {
      let resolved = false
      const timeout = setTimeout(() => {
        if (!resolved) {
          resolved = true
          resolve(
            NextResponse.json({
              success: false,
              error: "Appium server failed to start within 30 seconds",
            }),
          )
        }
      }, 30000)

      appiumProcess.stdout.on("data", (data) => {
        const output = data.toString()
        console.log("Appium stdout:", output)

        if (output.includes("Appium REST http interface listener started") && !resolved) {
          resolved = true
          clearTimeout(timeout)
          resolve(
            NextResponse.json({
              success: true,
              message: "Appium server started successfully",
              status: "running",
            }),
          )
        }
      })

      appiumProcess.stderr.on("data", (data) => {
        console.log("Appium stderr:", data.toString())
      })

      appiumProcess.on("error", (error) => {
        console.error("Failed to start Appium:", error)
        if (!resolved) {
          resolved = true
          clearTimeout(timeout)
          resolve(
            NextResponse.json({
              success: false,
              error: `Failed to start Appium: ${error.message}`,
            }),
          )
        }
      })

      appiumProcess.on("close", (code) => {
        console.log(`Appium process exited with code ${code}`)
        appiumProcess = null
      })
    })
  } catch (error) {
    console.error("Error starting Appium server:", error)
    return NextResponse.json({
      success: false,
      error: "Failed to start Appium server: " + error.message,
    })
  }
}
