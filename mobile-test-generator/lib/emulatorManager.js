import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

export class EmulatorManager {
  constructor() {
    this.emulators = []
  }

  async getRunningEmulators() {
    try {
      console.log("🔍 Detecting running emulators...")

      // Get list of connected devices
      const { stdout } = await execAsync("adb devices -l")
      console.log("📱 ADB devices output:", stdout)

      const lines = stdout.split("\n").filter((line) => line.trim() && !line.includes("List of devices"))
      const emulators = []

      for (const line of lines) {
        const parts = line.trim().split(/\s+/)
        const deviceId = parts[0]
        const status = parts[1]

        if (status === "device" && deviceId.includes("emulator")) {
          try {
            // Get emulator details
            const deviceInfo = await this.getEmulatorInfo(deviceId)
            emulators.push({
              id: deviceId,
              deviceId: deviceId,
              name: deviceInfo.name || deviceId,
              platform: "Android",
              version: deviceInfo.version || "Unknown",
              manufacturer: "Google",
              model: deviceInfo.model || "Android Emulator",
              type: "emulator",
              status: "connected",
              apiLevel: deviceInfo.apiLevel || "Unknown",
              arch: deviceInfo.arch || "Unknown",
              lastSeen: new Date(),
            })
          } catch (error) {
            console.warn(`⚠️ Failed to get info for ${deviceId}:`, error.message)
            // Add basic emulator info even if detailed info fails
            emulators.push({
              id: deviceId,
              deviceId: deviceId,
              name: deviceId,
              platform: "Android",
              version: "Unknown",
              manufacturer: "Google",
              model: "Android Emulator",
              type: "emulator",
              status: "connected",
              apiLevel: "Unknown",
              arch: "Unknown",
              lastSeen: new Date(),
            })
          }
        }
      }

      console.log(
        `✅ Found ${emulators.length} running emulators:`,
        emulators.map((e) => e.name),
      )
      this.emulators = emulators
      return emulators
    } catch (error) {
      console.error("❌ Error detecting emulators:", error)
      return []
    }
  }

  async getEmulatorInfo(deviceId) {
    try {
      // Get device properties
      const [nameResult, versionResult, apiResult, modelResult, archResult] = await Promise.allSettled([
        execAsync(`adb -s ${deviceId} shell getprop ro.product.model`),
        execAsync(`adb -s ${deviceId} shell getprop ro.build.version.release`),
        execAsync(`adb -s ${deviceId} shell getprop ro.build.version.sdk`),
        execAsync(`adb -s ${deviceId} shell getprop ro.product.device`),
        execAsync(`adb -s ${deviceId} shell getprop ro.product.cpu.abi`),
      ])

      return {
        name: nameResult.status === "fulfilled" ? nameResult.value.stdout.trim() : deviceId,
        version: versionResult.status === "fulfilled" ? versionResult.value.stdout.trim() : "Unknown",
        apiLevel: apiResult.status === "fulfilled" ? apiResult.value.stdout.trim() : "Unknown",
        model: modelResult.status === "fulfilled" ? modelResult.value.stdout.trim() : "Android Emulator",
        arch: archResult.status === "fulfilled" ? archResult.value.stdout.trim() : "Unknown",
      }
    } catch (error) {
      console.warn(`⚠️ Failed to get detailed info for ${deviceId}:`, error.message)
      return {
        name: deviceId,
        version: "Unknown",
        apiLevel: "Unknown",
        model: "Android Emulator",
        arch: "Unknown",
      }
    }
  }

  async installApp(deviceId, appPath) {
    try {
      console.log(`📱 Installing app on ${deviceId}: ${appPath}`)
      const { stdout, stderr } = await execAsync(`adb -s ${deviceId} install -r "${appPath}"`)

      if (stderr && stderr.includes("INSTALL_FAILED")) {
        throw new Error(`Installation failed: ${stderr}`)
      }

      console.log(`✅ App installed successfully on ${deviceId}`)
      return { success: true, output: stdout }
    } catch (error) {
      console.error(`❌ Failed to install app on ${deviceId}:`, error)
      throw error
    }
  }

  async uninstallApp(deviceId, packageName) {
    try {
      console.log(`🗑️ Uninstalling ${packageName} from ${deviceId}`)
      await execAsync(`adb -s ${deviceId} uninstall ${packageName}`)
      console.log(`✅ App uninstalled successfully from ${deviceId}`)
      return { success: true }
    } catch (error) {
      console.warn(`⚠️ Failed to uninstall ${packageName} from ${deviceId}:`, error.message)
      return { success: false, error: error.message }
    }
  }

  async takeScreenshot(deviceId) {
    try {
      const timestamp = Date.now()
      const screenshotPath = `/tmp/screenshot_${deviceId}_${timestamp}.png`

      await execAsync(`adb -s ${deviceId} exec-out screencap -p > ${screenshotPath}`)

      // Read and encode screenshot
      const fs = await import("fs")
      const screenshot = fs.readFileSync(screenshotPath)
      const base64Screenshot = screenshot.toString("base64")

      // Clean up temp file
      fs.unlinkSync(screenshotPath)

      return `data:image/png;base64,${base64Screenshot}`
    } catch (error) {
      console.error(`❌ Failed to take screenshot from ${deviceId}:`, error)
      throw error
    }
  }
}

export default EmulatorManager
