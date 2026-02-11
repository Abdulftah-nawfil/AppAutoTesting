import { exec } from "child_process"
import { promisify } from "util"
import prisma from "./database.js"

const execAsync = promisify(exec)

class DeviceManager {
  async getConnectedDevices() {
    try {
      console.log("🔍 Getting connected devices...")

      // Get Android devices via ADB
      const androidDevices = await this.getAndroidDevices()

      // Get iOS simulators
      const iosDevices = await this.getIOSDevices()

      // Combine all devices
      const allDevices = [...androidDevices, ...iosDevices]
      console.log(`📱 Found ${allDevices.length} devices total`)

      // Update database with current devices
      await this.updateDevicesInDatabase(allDevices)

      // Return devices from database
      const dbDevices = await prisma.device.findMany({
        orderBy: { lastSeen: "desc" },
      })

      console.log(`💾 Database has ${dbDevices.length} devices`)
      return dbDevices
    } catch (error) {
      console.error("❌ Error getting connected devices:", error)
      return []
    }
  }

  async getAndroidDevices() {
    try {
      const { stdout } = await execAsync("adb devices -l")
      const lines = stdout.split("\n").filter((line) => line.trim() && !line.includes("List of devices"))

      const devices = []
      for (const line of lines) {
        const parts = line.trim().split(/\s+/)
        if (parts.length >= 2 && parts[1] === "device") {
          const deviceId = parts[0]
          const modelMatch = line.match(/model:([^\s]+)/)
          const model = modelMatch ? modelMatch[1].replace(/_/g, " ") : "Android Device"

          // Get additional device info
          let manufacturer = "Unknown"
          let version = "Unknown"

          try {
            const { stdout: propOutput } = await execAsync(`adb -s ${deviceId} shell getprop ro.product.manufacturer`)
            manufacturer = propOutput.trim() || "Unknown"
          } catch (e) {
            console.warn(`⚠️ Could not get manufacturer for ${deviceId}`)
          }

          try {
            const { stdout: versionOutput } = await execAsync(
              `adb -s ${deviceId} shell getprop ro.build.version.release`,
            )
            version = versionOutput.trim() || "Unknown"
          } catch (e) {
            console.warn(`⚠️ Could not get version for ${deviceId}`)
          }

          devices.push({
            deviceId,
            name: model,
            platform: "Android",
            type: deviceId.includes("emulator") ? "emulator" : "device",
            status: "connected",
            manufacturer,
            model,
            version,
          })
        }
      }

      console.log(`🤖 Found ${devices.length} Android devices`)
      return devices
    } catch (error) {
      console.log("⚠️ ADB not available or no Android devices connected")
      return []
    }
  }

  async getIOSDevices() {
    try {
      const { stdout } = await execAsync("xcrun simctl list devices --json")
      const data = JSON.parse(stdout)

      const devices = []
      for (const runtime in data.devices) {
        const runtimeDevices = data.devices[runtime]
        for (const device of runtimeDevices) {
          if (device.state === "Booted") {
            devices.push({
              deviceId: device.udid,
              name: device.name,
              platform: "iOS",
              type: "simulator",
              status: "connected",
              manufacturer: "Apple",
              model: device.name,
              version: runtime.replace("com.apple.CoreSimulator.SimRuntime.iOS-", "").replace("-", "."),
            })
          }
        }
      }

      console.log(`🍎 Found ${devices.length} iOS devices`)
      return devices
    } catch (error) {
      console.log("⚠️ iOS Simulator not available")
      return []
    }
  }

  async updateDevicesInDatabase(currentDevices) {
    try {
      console.log(`💾 Updating ${currentDevices.length} devices in database...`)

      // Mark all devices as disconnected first
      await prisma.device.updateMany({
        data: {
          status: "disconnected",
          updatedAt: new Date(),
        },
      })

      // Update or create current devices with only valid schema fields
      for (const device of currentDevices) {
        try {
          await prisma.device.upsert({
            where: { deviceId: device.deviceId },
            update: {
              status: device.status,
              lastSeen: new Date(),
              updatedAt: new Date(),
              name: device.name,
              platform: device.platform,
              manufacturer: device.manufacturer,
              model: device.model,
              version: device.version,
            },
            create: {
              deviceId: device.deviceId,
              name: device.name,
              platform: device.platform,
              type: device.type,
              status: device.status,
              manufacturer: device.manufacturer,
              model: device.model,
              version: device.version,
              lastSeen: new Date(),
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          })
          console.log(`✅ Updated device: ${device.deviceId}`)
        } catch (deviceError) {
          console.error(`❌ Failed to update device ${device.deviceId}:`, deviceError.message)
        }
      }
    } catch (error) {
      console.error("❌ Error updating devices in database:", error)
    }
  }

  async startAndroidEmulator(avdName) {
    try {
      const { stdout } = await execAsync(`emulator -avd ${avdName} -no-snapshot-load &`)
      return { success: true, message: `Starting emulator ${avdName}` }
    } catch (error) {
      return { success: false, error: error.message }
    }
  }

  async installApp(deviceId, appPath, platform) {
    try {
      if (platform === "android") {
        const { stdout } = await execAsync(`adb -s ${deviceId} install ${appPath}`)
        return { success: true, message: "App installed successfully" }
      } else if (platform === "ios") {
        const { stdout } = await execAsync(`xcrun simctl install ${deviceId} ${appPath}`)
        return { success: true, message: "App installed successfully" }
      }
    } catch (error) {
      return { success: false, error: error.message }
    }
  }
}

export default DeviceManager
