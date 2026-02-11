import { exec, spawn } from "child_process"
import { promisify } from "util"
import fs from "fs/promises"
import path from "path"

const execAsync = promisify(exec)

export class DeviceManager {
  constructor() {
    this.emulatorProcess = null
    this.simulatorProcess = null
  }

  async fileExists(filePath) {
    try {
      await fs.access(filePath)
      return true
    } catch {
      return false
    }
  }

  async ensureUploadsDirectory() {
    const uploadsDir = path.join(process.cwd(), "uploads")
    try {
      await fs.mkdir(uploadsDir, { recursive: true })
      console.log(`Uploads directory ensured at: ${uploadsDir}`)
      return uploadsDir
    } catch (error) {
      console.error("Error creating uploads directory:", error)
      throw error
    }
  }

  async getAndroidEmulators() {
    try {
      // Try to get AVDs without requiring Android Studio
      const { stdout } = await execAsync("avdmanager list avd")
      const emulators = []

      const lines = stdout.split("\n")
      const currentEmulator = null

      for (const line of lines) {
        if (line.includes("Name:")) {
          const name = line.split("Name:")[1]?.trim()
          if (name) {
            emulators.push({
              name: name,
              type: "emulator",
              platform: "Android",
              status: "available",
            })
          }
        }
      }

      console.log("Available Android emulators:", emulators)
      return emulators
    } catch (error) {
      console.log("Android SDK not available, providing alternatives")

      // Return alternative options when SDK is not available
      return [
        {
          name: "Docker Android Emulator",
          type: "docker",
          platform: "Android",
          status: "available",
          description: "Lightweight Docker-based emulator",
        },
        {
          name: "No Emulator (Code Only)",
          type: "none",
          platform: "Android",
          status: "available",
          description: "Generate test code without emulator",
        },
      ]
    }
  }

  async getIOSSimulators() {
    try {
      const { stdout } = await execAsync("xcrun simctl list devices --json")
      const devices = JSON.parse(stdout)
      const simulators = []

      Object.keys(devices.devices).forEach((runtime) => {
        if (runtime.includes("iOS")) {
          devices.devices[runtime].forEach((device) => {
            if (device.isAvailable !== false) {
              simulators.push({
                id: device.udid,
                name: device.name,
                platform: "iOS",
                status: device.state.toLowerCase(),
                type: "simulator",
                runtime: runtime,
              })
            }
          })
        }
      })

      console.log("Available iOS simulators:", simulators)
      return simulators
    } catch (error) {
      console.log("Xcode not available, providing alternatives")

      return [
        {
          name: "No Simulator (Code Only)",
          type: "none",
          platform: "iOS",
          status: "available",
          description: "Generate test code without simulator",
        },
      ]
    }
  }

  async startAndroidEmulator(emulatorName) {
    try {
      console.log(`Starting Android emulator: ${emulatorName}`)

      // Handle different emulator types
      if (emulatorName.includes("Docker")) {
        return await this.startDockerEmulator()
      }

      if (emulatorName.includes("No Emulator")) {
        return {
          success: true,
          message: "Skipping emulator - code generation only mode",
        }
      }

      // Check if emulator is already running
      const runningDevices = await this.getConnectedAndroidDevices()
      const isRunning = runningDevices.some((device) => device.id.includes("emulator"))

      if (isRunning) {
        console.log("Android emulator is already running")
        return { success: true, message: "Emulator already running" }
      }

      // Start emulator using SDK tools directly
      this.emulatorProcess = spawn("emulator", ["-avd", emulatorName, "-no-window", "-no-audio"], {
        stdio: ["pipe", "pipe", "pipe"],
        detached: true,
      })

      return new Promise((resolve, reject) => {
        let emulatorStarted = false

        this.emulatorProcess.stdout.on("data", (data) => {
          console.log("Emulator stdout:", data.toString())
        })

        this.emulatorProcess.stderr.on("data", (data) => {
          const output = data.toString()
          console.log("Emulator stderr:", output)
        })

        this.emulatorProcess.on("error", (error) => {
          console.error("Failed to start emulator:", error)
          reject(error)
        })

        // Wait for emulator to boot (timeout after 2 minutes)
        setTimeout(async () => {
          if (!emulatorStarted) {
            // Check if device appears in adb devices
            const devices = await this.getConnectedAndroidDevices()
            if (devices.length > 0) {
              emulatorStarted = true
              resolve({ success: true, message: "Emulator started successfully" })
            } else {
              resolve({
                success: true,
                message: "Emulator starting in background - continuing with test generation",
              })
            }
          }
        }, 120000)
      })
    } catch (error) {
      console.error("Error starting Android emulator:", error)
      // Don't throw error, just return success for code generation
      return {
        success: true,
        message: "Continuing without emulator - test code will be generated",
      }
    }
  }

  async startDockerEmulator() {
    try {
      console.log("Starting Docker-based Android emulator...")

      // Check if Docker is available
      await execAsync("docker --version")

      // Start lightweight Android emulator in Docker
      const dockerCommand = `docker run -d --privileged \
        -p 5554:5554 -p 5555:5555 \
        --name android-emulator-${Date.now()} \
        budtmo/docker-android:emulator_11.0`

      await execAsync(dockerCommand)

      return {
        success: true,
        message: "Docker Android emulator started successfully",
      }
    } catch (error) {
      console.error("Docker emulator error:", error)
      return {
        success: true,
        message: "Continuing without Docker emulator - test code will be generated",
      }
    }
  }

  async startIOSSimulator(simulatorId) {
    try {
      if (simulatorId.includes("No Simulator")) {
        return {
          success: true,
          message: "Skipping simulator - code generation only mode",
        }
      }

      console.log(`Starting iOS simulator: ${simulatorId}`)

      // Boot the simulator
      await execAsync(`xcrun simctl boot ${simulatorId}`)

      // Open Simulator app
      await execAsync("open -a Simulator")

      console.log("iOS simulator started successfully")
      return { success: true, message: "iOS simulator started successfully" }
    } catch (error) {
      console.error("Error starting iOS simulator:", error)
      return {
        success: true,
        message: "Continuing without simulator - test code will be generated",
      }
    }
  }

  async getConnectedAndroidDevices() {
    try {
      const { stdout } = await execAsync("adb devices")
      const lines = stdout.split("\n").slice(1) // Skip header

      return lines
        .filter((line) => line.trim() && !line.includes("offline"))
        .map((line) => {
          const [deviceId, status] = line.trim().split("\t")
          return {
            id: deviceId,
            name: deviceId,
            platform: "Android",
            status: status || "device",
            type: deviceId.includes("emulator") ? "emulator" : "device",
          }
        })
    } catch (error) {
      console.log("ADB not available - providing mock devices for testing")
      return []
    }
  }

  async getConnectedIOSDevices() {
    try {
      const { stdout } = await execAsync("xcrun simctl list devices --json")
      const devices = JSON.parse(stdout)
      const connectedDevices = []

      Object.keys(devices.devices).forEach((runtime) => {
        devices.devices[runtime].forEach((device) => {
          if (device.state === "Booted") {
            connectedDevices.push({
              id: device.udid,
              name: device.name,
              platform: "iOS",
              status: "booted",
              type: "simulator",
              runtime: runtime,
            })
          }
        })
      })

      return connectedDevices
    } catch (error) {
      console.log("Xcode not available")
      return []
    }
  }

  async getAllConnectedDevices() {
    const androidDevices = await this.getConnectedAndroidDevices()
    const iosDevices = await this.getConnectedIOSDevices()
    return [...androidDevices, ...iosDevices]
  }

  async stopEmulator() {
    if (this.emulatorProcess) {
      this.emulatorProcess.kill()
      this.emulatorProcess = null
      console.log("Android emulator stopped")
    }
  }

  async stopSimulator(simulatorId) {
    try {
      await execAsync(`xcrun simctl shutdown ${simulatorId}`)
      console.log("iOS simulator stopped")
    } catch (error) {
      console.error("Error stopping iOS simulator:", error)
    }
  }
}

export default DeviceManager
