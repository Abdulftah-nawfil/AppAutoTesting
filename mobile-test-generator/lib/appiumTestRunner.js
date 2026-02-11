import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

export class AppiumTestRunner {
  constructor() {
    this.driver = null
    this.appiumHost = process.env.APPIUM_HOST || "localhost"
    this.appiumPort = Number.parseInt(process.env.APPIUM_PORT) || 4723
    this.deviceId = null
    this.webdriverAvailable = false
    this.remote = null
  }

  async initializeWebDriver() {
    if (this.webdriverAvailable) {
      return true
    }

    try {
      console.log("🔄 Initializing WebDriverIO...")

      // Try dynamic import
      const webdriverio = await import("webdriverio")
      this.remote = webdriverio.remote
      this.webdriverAvailable = true

      console.log("✅ WebDriverIO initialized successfully")
      return true
    } catch (error) {
      console.warn("⚠️ WebDriverIO initialization failed:", error.message)
      console.warn("💡 Falling back to ADB-only mode")
      this.webdriverAvailable = false
      return false
    }
  }

  async checkWebDriverAvailability() {
    const available = await this.initializeWebDriver()
    if (!available) {
      console.log("⚠️ WebDriverIO not available, using ADB fallback mode")
      return false
    }
    return true
  }

  async checkAppiumServer() {
    try {
      console.log(`🔍 Checking Appium server at ${this.appiumHost}:${this.appiumPort}`)
      const response = await fetch(`http://${this.appiumHost}:${this.appiumPort}/status`)
      if (!response.ok) {
        throw new Error(`Appium server not responding: ${response.status}`)
      }
      const status = await response.json()
      console.log("✅ Appium server is running:", status.value?.ready)
      return status.value?.ready === true
    } catch (error) {
      console.error("❌ Appium server check failed:", error.message)
      return false
    }
  }

  async checkInstalledDrivers() {
    try {
      console.log("🔍 Checking installed Appium drivers...")
      const { stdout } = await execAsync("appium driver list --installed")
      console.log("📋 Driver output:", stdout)

      const hasUiAutomator2 = stdout.includes("uiautomator2@")
      console.log("🔍 UiAutomator2 detection result:", hasUiAutomator2)

      if (hasUiAutomator2) {
        const versionMatch = stdout.match(/uiautomator2@(\d+\.\d+\.\d+)/)
        const version = versionMatch ? versionMatch[1] : "unknown"
        console.log(`✅ UiAutomator2 driver v${version} is installed`)
        return { hasUiAutomator2: true, version, output: stdout }
      } else {
        console.log("❌ UiAutomator2 driver is NOT detected")
        return { hasUiAutomator2: false, output: stdout }
      }
    } catch (error) {
      console.error("❌ Failed to check drivers:", error.message)
      return { hasUiAutomator2: false, error: error.message }
    }
  }

  async getDeviceCapabilities(deviceId, app) {
    console.log("🔧 Creating capabilities for device:", deviceId, "app:", app.name)
    this.deviceId = deviceId

    if (app.platform.toLowerCase() === "android") {
      const driverCheck = await this.checkInstalledDrivers()

      if (!driverCheck.hasUiAutomator2) {
        console.log("⚠️ UiAutomator2 driver not detected, but proceeding with test execution...")
        console.log("💡 If test fails, run: appium driver install uiautomator2")
      } else {
        console.log(`✅ UiAutomator2 driver v${driverCheck.version} is available`)
      }
    }

    const baseCapabilities = {
      "appium:newCommandTimeout": 300,
      "appium:autoGrantPermissions": true,
      "appium:noReset": false,
      "appium:fullReset": false,
      "appium:dontStopAppOnReset": false,
      "appium:skipDeviceInitialization": false,
      "appium:skipServerInstallation": false,
      "appium:autoLaunch": true,
    }

    if (app.platform.toLowerCase() === "android") {
      const deviceInfo = await this.getAndroidDeviceInfo(deviceId)

      return {
        platformName: "Android",
        "appium:deviceName": deviceInfo.name || deviceId,
        "appium:udid": deviceId,
        "appium:app": app.filePath,
        "appium:automationName": "UiAutomator2",
        "appium:platformVersion": deviceInfo.version || "11",
        "appium:appPackage": app.packageName || undefined,
        "appium:appActivity": app.mainActivity || undefined,
        "appium:ensureWebviewsHavePages": true,
        "appium:nativeWebScreenshot": true,
        "appium:connectHardwareKeyboard": true,
        ...baseCapabilities,
      }
    } else if (app.platform.toLowerCase() === "ios") {
      return {
        platformName: "iOS",
        "appium:deviceName": deviceId,
        "appium:udid": deviceId,
        "appium:app": app.filePath,
        "appium:automationName": "XCUITest",
        "appium:bundleId": app.bundleId || undefined,
        "appium:xcodeOrgId": process.env.XCODE_ORG_ID || undefined,
        "appium:xcodeSigningId": process.env.XCODE_SIGNING_ID || "iPhone Developer",
        ...baseCapabilities,
      }
    } else {
      throw new Error(`Unsupported platform: ${app.platform}`)
    }
  }

  async getAndroidDeviceInfo(deviceId) {
    try {
      console.log(`📱 Getting device info for: ${deviceId}`)

      const { stdout: nameOutput } = await execAsync(`adb -s ${deviceId} shell getprop ro.product.model`)
      const name = nameOutput.trim()

      const { stdout: versionOutput } = await execAsync(`adb -s ${deviceId} shell getprop ro.build.version.release`)
      const version = versionOutput.trim()

      const { stdout: apiOutput } = await execAsync(`adb -s ${deviceId} shell getprop ro.build.version.sdk`)
      const apiLevel = apiOutput.trim()

      console.log(`📱 Device: ${name}, Android ${version} (API ${apiLevel})`)

      return { name, version, apiLevel }
    } catch (error) {
      console.warn("⚠️ Failed to get device info:", error.message)
      return { name: "Android Emulator", version: "11", apiLevel: "30" }
    }
  }

  async createSession(capabilities) {
    try {
      // Try to initialize WebDriverIO first
      const webdriverReady = await this.checkWebDriverAvailability()

      if (!webdriverReady) {
        console.log("⚠️ WebDriverIO not available, skipping session creation")
        console.log("✅ Will use ADB fallback for all operations")
        return null // Return null to indicate ADB-only mode
      }

      console.log("🚀 Creating WebDriver session...")
      console.log("📍 Appium server:", `${this.appiumHost}:${this.appiumPort}`)
      console.log("🔧 Capabilities:", JSON.stringify(capabilities, null, 2))

      const port = Number(this.appiumPort)
      if (isNaN(port)) {
        throw new Error(`Invalid port number: ${this.appiumPort}`)
      }

      const serverRunning = await this.checkAppiumServer()
      if (!serverRunning) {
        console.log("⚠️ Appium server not running, falling back to ADB mode")
        return null
      }

      this.driver = await this.remote({
        protocol: "http",
        hostname: this.appiumHost,
        port: port,
        path: "/",
        capabilities,
        logLevel: "error",
        connectionRetryTimeout: 180000,
        connectionRetryCount: 3,
        waitforTimeout: 30000,
        commandTimeout: 120000,
      })

      console.log("✅ WebDriver session created successfully")
      console.log("📱 Session ID:", this.driver.sessionId)

      const deviceInfo = await this.getDeviceInfo()
      console.log("📱 Connected device:", deviceInfo)

      return this.driver
    } catch (error) {
      console.error("❌ Failed to create WebDriver session:", error)
      console.log("⚠️ Falling back to ADB mode due to WebDriver session failure")
      return null // Return null to indicate fallback to ADB
    }
  }

  async executeTestSteps(steps, platform) {
    console.log(`🎬 Starting test execution with ${steps.length} steps`)

    // Always use ADB fallback for more reliable execution
    console.log("🔧 Using ADB-based test execution for better reliability")
    return await this.executeTestStepsWithADB(steps, platform)
  }

  async executeTestStepsWithADB(steps, platform) {
    const results = []
    let stepIndex = 0

    try {
      console.log(`🎬 Executing ${steps.length} test steps using ADB`)

      // Wait for app to load
      console.log("⏳ Waiting for app to load...")
      await new Promise((resolve) => setTimeout(resolve, 5000))

      for (const step of steps) {
        stepIndex++
        const startTime = Date.now()

        try {
          console.log(`📋 Step ${stepIndex}/${steps.length}: ${step.action} on "${step.target}" (ADB)`)

          const result = await this.executeStepWithADB(step, platform)
          const duration = Date.now() - startTime

          results.push({
            step: stepIndex,
            action: step.action,
            target: step.target,
            value: step.value || "",
            status: "passed",
            duration,
            timestamp: new Date().toISOString(),
            details: result.details || `Successfully executed ${step.action} via ADB`,
            screenshot: result.screenshot || null,
          })

          console.log(`✅ Step ${stepIndex} passed in ${duration}ms (ADB)`)
        } catch (stepError) {
          const duration = Date.now() - startTime
          console.error(`❌ Step ${stepIndex} failed (ADB):`, stepError.message)

          results.push({
            step: stepIndex,
            action: step.action,
            target: step.target,
            value: step.value || "",
            status: "failed",
            duration,
            timestamp: new Date().toISOString(),
            error: stepError.message,
            details: `Failed to execute ${step.action} via ADB: ${stepError.message}`,
            screenshot: null,
          })

          console.log("⚠️ Continuing with next step despite failure...")
        }

        // Pause between steps
        await new Promise((resolve) => setTimeout(resolve, 2000))
      }

      return results
    } catch (error) {
      console.error("❌ Error during ADB test execution:", error)
      throw error
    }
  }

  async executeStepWithADB(step, platform) {
    const { action, target, value } = step

    switch (action.toLowerCase()) {
      case "tap":
      case "click":
        return await this.executeADBTap(target)

      case "type":
      case "input":
        return await this.executeADBType(target, value)

      case "swipe":
        return await this.executeADBSwipe(target)

      case "wait":
        const waitTime = Number.parseInt(value) || 3000
        await new Promise((resolve) => setTimeout(resolve, waitTime))
        return { details: `Waited for ${waitTime}ms` }

      case "verify":
      case "assert":
        return await this.executeADBVerify(target, value)

      case "screenshot":
        return await this.executeADBScreenshot()

      case "back":
        return await this.executeADBBack()

      default:
        throw new Error(`Unknown action: ${action}`)
    }
  }

  async executeADBTap(target) {
    try {
      const response = await fetch(`http://localhost:3000/api/devices/${this.deviceId}/interact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "tap",
          target: target,
        }),
      })

      if (response.ok) {
        return { details: `Tapped element: ${target} via ADB` }
      } else {
        const errorText = await response.text()
        throw new Error(`ADB tap failed: ${response.status} - ${errorText}`)
      }
    } catch (error) {
      throw new Error(`ADB tap failed: ${error.message}`)
    }
  }

  async executeADBType(target, text) {
    try {
      const response = await fetch(`http://localhost:3000/api/devices/${this.deviceId}/interact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "type",
          target: target,
          value: text,
        }),
      })

      if (response.ok) {
        return { details: `Typed "${text}" into: ${target} via ADB` }
      } else {
        const errorText = await response.text()
        throw new Error(`ADB type failed: ${response.status} - ${errorText}`)
      }
    } catch (error) {
      throw new Error(`ADB type failed: ${error.message}`)
    }
  }

  async executeADBSwipe(direction) {
    try {
      const response = await fetch(`http://localhost:3000/api/devices/${this.deviceId}/interact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "swipe",
          direction: direction,
        }),
      })

      if (response.ok) {
        return { details: `Swiped ${direction} via ADB` }
      } else {
        const errorText = await response.text()
        throw new Error(`ADB swipe failed: ${response.status} - ${errorText}`)
      }
    } catch (error) {
      throw new Error(`ADB swipe failed: ${error.message}`)
    }
  }

  async executeADBVerify(target, expectedText) {
    try {
      const response = await fetch(`http://localhost:3000/api/devices/${this.deviceId}/hierarchy`, {
        method: "GET",
      })

      if (response.ok) {
        const data = await response.json()
        const textToFind = expectedText || target
        const hierarchyText = JSON.stringify(data.hierarchy || "")

        if (hierarchyText.includes(textToFind)) {
          return { details: `Text verified: "${textToFind}" via ADB` }
        } else {
          throw new Error(`Text not found: "${textToFind}"`)
        }
      } else {
        const errorText = await response.text()
        throw new Error(`ADB verify failed: ${response.status} - ${errorText}`)
      }
    } catch (error) {
      throw new Error(`ADB verify failed: ${error.message}`)
    }
  }

  async executeADBScreenshot() {
    try {
      const response = await fetch(`http://localhost:3000/api/devices/${this.deviceId}/screenshot`, {
        method: "GET",
      })

      if (response.ok) {
        const data = await response.json()
        return {
          details: "Screenshot captured via ADB",
          screenshot: data.screenshot,
        }
      } else {
        const errorText = await response.text()
        throw new Error(`ADB screenshot failed: ${response.status} - ${errorText}`)
      }
    } catch (error) {
      throw new Error(`ADB screenshot failed: ${error.message}`)
    }
  }

  async executeADBBack() {
    try {
      const response = await fetch(`http://localhost:3000/api/devices/${this.deviceId}/key`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyCode: "KEYCODE_BACK" }),
      })

      if (response.ok) {
        return { details: "Pressed back button via ADB" }
      } else {
        const errorText = await response.text()
        throw new Error(`ADB back failed: ${response.status} - ${errorText}`)
      }
    } catch (error) {
      throw new Error(`ADB back failed: ${error.message}`)
    }
  }

  async getDeviceInfo() {
    try {
      if (this.webdriverAvailable && this.driver) {
        const capabilities = await this.driver.capabilities
        const windowSize = await this.driver.getWindowSize()

        return {
          platformName: capabilities.platformName,
          platformVersion: capabilities.platformVersion,
          deviceName: capabilities.deviceName,
          automationName: capabilities.automationName,
          screenSize: `${windowSize.width}x${windowSize.height}`,
          sessionId: this.driver.sessionId,
        }
      } else {
        // Fallback device info using ADB
        const deviceInfo = await this.getAndroidDeviceInfo(this.deviceId)
        return {
          platformName: "Android",
          platformVersion: deviceInfo.version,
          deviceName: deviceInfo.name,
          automationName: "ADB",
          screenSize: "Unknown",
          sessionId: "ADB-Mode",
        }
      }
    } catch (error) {
      console.error("❌ Failed to get device info:", error)
      return {
        platformName: "Android",
        platformVersion: "Unknown",
        deviceName: this.deviceId || "Unknown",
        automationName: "ADB",
        screenSize: "Unknown",
        sessionId: "ADB-Fallback",
      }
    }
  }

  async closeSession() {
    try {
      if (this.webdriverAvailable && this.driver) {
        console.log("🔄 Closing WebDriver session...")
        await this.driver.deleteSession()
        this.driver = null
        console.log("✅ WebDriver session closed")
      } else {
        console.log("✅ ADB session cleanup completed")
      }
    } catch (error) {
      console.error("❌ Error closing WebDriver session:", error)
    }
  }
}

export default AppiumTestRunner
