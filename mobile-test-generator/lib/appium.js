import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

class AppiumManager {
  constructor() {
    this.isRunning = false
    this.port = process.env.APPIUM_PORT || 4723
    this.host = process.env.APPIUM_HOST || "localhost"
  }

  async getDevices() {
    try {
      const devices = []

      // Get Android devices
      try {
        const { stdout: adbOutput } = await execAsync("adb devices -l")
        const adbLines = adbOutput.split("\n").slice(1) // Skip header

        adbLines.forEach((line) => {
          if (line.trim() && !line.includes("offline") && line.includes("device")) {
            const parts = line.trim().split(/\s+/)
            const deviceId = parts[0]
            const modelMatch = line.match(/model:([^\s]+)/)
            const model = modelMatch ? modelMatch[1].replace(/_/g, " ") : "Android Device"

            devices.push({
              id: deviceId,
              deviceId: deviceId,
              name: model,
              platform: "Android",
              status: "available",
              type: deviceId.includes("emulator") ? "emulator" : "device",
              version: "Unknown",
            })
          }
        })
      } catch (error) {
        console.log("No Android devices found or ADB not available")
      }

      // Get iOS devices (simulators)
      try {
        const { stdout: xcrunOutput } = await execAsync("xcrun simctl list devices --json")
        const iosDevices = JSON.parse(xcrunOutput)

        Object.keys(iosDevices.devices).forEach((runtime) => {
          iosDevices.devices[runtime].forEach((device) => {
            if (device.state === "Booted") {
              devices.push({
                id: device.udid,
                deviceId: device.udid,
                name: device.name,
                platform: "iOS",
                status: "available",
                type: "simulator",
                version: runtime.replace("com.apple.CoreSimulator.SimRuntime.", "").replace("-", " "),
              })
            }
          })
        })
      } catch (error) {
        console.log("No iOS simulators found or Xcode not available")
      }

      return devices
    } catch (error) {
      console.error("Error getting devices:", error)
      return []
    }
  }

  async startServer() {
    try {
      const { stdout } = await execAsync(`appium --port ${this.port} --host ${this.host} &`)
      this.isRunning = true
      return { success: true, message: "Appium server started successfully" }
    } catch (error) {
      return { success: false, error: error.message }
    }
  }

  async stopServer() {
    try {
      await execAsync(`pkill -f "appium.*${this.port}"`)
      this.isRunning = false
      return { success: true, message: "Appium server stopped successfully" }
    } catch (error) {
      return { success: false, error: error.message }
    }
  }

  async getStatus() {
    try {
      const { stdout } = await execAsync(`lsof -ti:${this.port}`)
      this.isRunning = stdout.trim() !== ""
      return {
        isRunning: this.isRunning,
        port: this.port,
        host: this.host,
      }
    } catch (error) {
      this.isRunning = false
      return {
        isRunning: false,
        port: this.port,
        host: this.host,
      }
    }
  }
}

export default AppiumManager
