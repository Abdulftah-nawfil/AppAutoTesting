import { remote } from "webdriverio"
import { exec } from "child_process"
import { promisify } from "util"
import EmulatorManager from "./emulatorManager.js"

const execAsync = promisify(exec)

export class RealAppiumTestRunner {
  constructor() {
    this.driver = null
    this.emulatorManager = new EmulatorManager()
    this.appiumHost = process.env.APPIUM_HOST || "localhost"
    this.appiumPort = Number.parseInt(process.env.APPIUM_PORT) || 4723
  }

  async checkAppiumServer() {
    try {
      console.log(`🔍 Checking Appium server at ${this.appiumHost}:${this.appiumPort}`)
      const response = await fetch(`http://${this.appiumHost}:${this.appiumPort}/status`)

      if (!response.ok) {
        throw new Error(`Appium server not responding: ${response.status}`)
      }

      const status = await response.json()
      console.log("✅ Appium server status:", status.value)
      return status.value?.ready === true
    } catch (error) {
      console.error("❌ Appium server check failed:", error.message)
      return false
    }
  }

  async checkUiAutomator2Driver() {
    try {
      console.log("🔍 Checking UiAutomator2 driver installation...")
      const { stdout } = await execAsync("appium driver list --installed")

      const hasUiAutomator2 = stdout.includes("uiautomator2")

      if (hasUiAutomator2) {
        const versionMatch = stdout.match(/uiautomator2@(\d+\.\d+\.\d+)/)
        const version = versionMatch ? versionMatch[1] : "unknown"
        console.log(`✅ UiAutomator2 driver v${version} is installed`)
        return { installed: true, version }
      } else {
        console.log("❌ UiAutomator2 driver is NOT installed")
        return { installed: false }
      }
    } catch (error) {
      console.error("❌ Failed to check UiAutomator2 driver:", error.message)
      return { installed: false, error: error.message }
    }
  }

  async getRunningEmulators() {
    return await this.emulatorManager.getRunningEmulators()
  }

  async createCapabilities(deviceId, app) {
    console.log("🔧 Creating capabilities for:", { deviceId, appName: app.name, platform: app.platform })

    // Get emulator info
    const emulatorInfo = await this.emulatorManager.getEmulatorInfo(deviceId)

    const capabilities = {
      platformName: "Android",
      "appium:deviceName": emulatorInfo.name || deviceId,
      "appium:udid": deviceId,
      "appium:app": app.filePath,
      "appium:automationName": "UiAutomator2",
      "appium:platformVersion": emulatorInfo.version || "11",
      "appium:newCommandTimeout": 300,
      "appium:autoGrantPermissions": true,
      "appium:noReset": false,
      "appium:fullReset": false,
      "appium:autoLaunch": true,
      "appium:ensureWebviewsHavePages": true,
      "appium:nativeWebScreenshot": true,
      "appium:connectHardwareKeyboard": true,
      "appium:skipDeviceInitialization": false,
      "appium:skipServerInstallation": false,
      "appium:systemPort": 8200 + Math.floor(Math.random() * 100), // Random port to avoid conflicts
    }

    // Add app-specific capabilities if available
    if (app.packageName) {
      capabilities["appium:appPackage"] = app.packageName
    }

    if (app.mainActivity) {
      capabilities["appium:appActivity"] = app.mainActivity
    }

    console.log("🔧 Final capabilities:", JSON.stringify(capabilities, null, 2))
    return capabilities
  }

  async createSession(capabilities) {
    try {
      console.log("🚀 Creating WebDriver session...")

      // Ensure Appium server is running
      const serverRunning = await this.checkAppiumServer()
      if (!serverRunning) {
        throw new Error("Appium server is not running. Please start it with: appium server")
      }

      // Check UiAutomator2 driver
      const driverCheck = await this.checkUiAutomator2Driver()
      if (!driverCheck.installed) {
        throw new Error("UiAutomator2 driver not installed. Please run: appium driver install uiautomator2")
      }

      this.driver = await remote({
        protocol: "http",
        hostname: this.appiumHost,
        port: this.appiumPort,
        path: "/",
        capabilities,
        logLevel: "error",
        connectionRetryTimeout: 180000, // 3 minutes
        connectionRetryCount: 3,
        waitforTimeout: 30000,
        commandTimeout: 120000, // 2 minutes
      })

      console.log("✅ WebDriver session created successfully")
      console.log("📱 Session ID:", this.driver.sessionId)

      // Wait for app to load
      await this.driver.pause(5000)

      return this.driver
    } catch (error) {
      console.error("❌ Failed to create WebDriver session:", error)

      if (error.message.includes("Could not find a driver")) {
        throw new Error("UiAutomator2 driver not found. Run: appium driver install uiautomator2")
      } else if (error.message.includes("ECONNREFUSED")) {
        throw new Error(`Cannot connect to Appium server at ${this.appiumHost}:${this.appiumPort}`)
      } else {
        throw new Error(`WebDriver session failed: ${error.message}`)
      }
    }
  }

  async executeTestSteps(steps, platform) {
    const results = []
    let stepIndex = 0

    try {
      console.log(`🎬 Executing ${steps.length} test steps`)

      // Take initial screenshot
      const initialScreenshot = await this.takeScreenshot()

      for (const step of steps) {
        stepIndex++
        const startTime = Date.now()

        try {
          console.log(`📋 Step ${stepIndex}/${steps.length}: ${step.action} on "${step.target}"`)

          const result = await this.executeStep(step, platform)
          const duration = Date.now() - startTime

          // Take screenshot after each step
          const stepScreenshot = await this.takeScreenshot()

          results.push({
            step: stepIndex,
            action: step.action,
            target: step.target,
            value: step.value || "",
            status: "passed",
            duration,
            timestamp: new Date().toISOString(),
            details: result.details || `Successfully executed ${step.action}`,
            screenshot: stepScreenshot,
          })

          console.log(`✅ Step ${stepIndex} passed in ${duration}ms`)
        } catch (stepError) {
          const duration = Date.now() - startTime
          console.error(`❌ Step ${stepIndex} failed:`, stepError.message)

          // Take screenshot on failure
          const errorScreenshot = await this.takeScreenshot()

          results.push({
            step: stepIndex,
            action: step.action,
            target: step.target,
            value: step.value || "",
            status: "failed",
            duration,
            timestamp: new Date().toISOString(),
            error: stepError.message,
            details: `Failed to execute ${step.action}: ${stepError.message}`,
            screenshot: errorScreenshot,
          })

          // Continue with next step instead of stopping
          console.log("⚠️ Continuing with next step...")
        }

        // Pause between steps
        await this.driver.pause(2000)
      }

      return results
    } catch (error) {
      console.error("❌ Error during test execution:", error)
      throw error
    }
  }

  async executeStep(step, platform) {
    const { action, target, value } = step

    switch (action.toLowerCase()) {
      case "tap":
      case "click":
        return await this.tapElement(target)

      case "type":
      case "input":
        return await this.typeText(target, value)

      case "swipe":
        return await this.swipeScreen(target)

      case "wait":
        const waitTime = Number.parseInt(value) || 3000
        await this.driver.pause(waitTime)
        return { details: `Waited for ${waitTime}ms` }

      case "verify":
      case "assert":
        return await this.verifyText(target, value)

      case "screenshot":
        const screenshot = await this.takeScreenshot()
        return { details: "Screenshot captured", screenshot }

      case "back":
        await this.driver.back()
        return { details: "Pressed back button" }

      default:
        throw new Error(`Unknown action: ${action}`)
    }
  }

  async tapElement(target) {
    const selectors = [
      `android=new UiSelector().resourceId("${target}")`,
      `android=new UiSelector().text("${target}")`,
      `android=new UiSelector().textContains("${target}")`,
      `android=new UiSelector().description("${target}")`,
      `android=new UiSelector().descriptionContains("${target}")`,
      `android=new UiSelector().className("android.widget.Button").text("${target}")`,
      `android=new UiSelector().className("android.widget.TextView").text("${target}")`,
      `//*[@text="${target}"]`,
      `//*[@content-desc="${target}"]`,
      `//*[@resource-id="${target}"]`,
      `//*[contains(@text,"${target}")]`,
      `//*[contains(@content-desc,"${target}")]`,
    ]

    for (const selector of selectors) {
      try {
        console.log(`🔍 Trying selector: ${selector}`)
        const element = await this.driver.$(selector)

        if (await element.isExisting()) {
          await element.waitForDisplayed({ timeout: 10000 })
          await element.click()
          console.log(`✅ Successfully tapped element with selector: ${selector}`)
          return { details: `Tapped element: ${target}`, selector }
        }
      } catch (error) {
        console.log(`❌ Selector failed: ${selector} - ${error.message}`)
        continue
      }
    }

    throw new Error(`Element not found: ${target}`)
  }

  async typeText(target, text) {
    const selectors = [
      `android=new UiSelector().resourceId("${target}")`,
      `android=new UiSelector().className("android.widget.EditText")`,
      `android=new UiSelector().text("${target}")`,
      `android=new UiSelector().hint("${target}")`,
      `//*[@resource-id="${target}"]`,
      `//android.widget.EditText`,
    ]

    for (const selector of selectors) {
      try {
        console.log(`🔍 Trying input selector: ${selector}`)
        const element = await this.driver.$(selector)

        if (await element.isExisting()) {
          await element.waitForDisplayed({ timeout: 10000 })
          await element.clearValue()
          await element.setValue(text)
          console.log(`✅ Successfully typed "${text}" into element: ${selector}`)
          return { details: `Typed "${text}" into: ${target}`, selector }
        }
      } catch (error) {
        console.log(`❌ Input selector failed: ${selector} - ${error.message}`)
        continue
      }
    }

    throw new Error(`Input field not found: ${target}`)
  }

  async swipeScreen(direction) {
    try {
      const { width, height } = await this.driver.getWindowSize()
      const centerX = Math.floor(width / 2)
      const centerY = Math.floor(height / 2)

      const swipeActions = {
        up: { startX: centerX, startY: centerY + 200, endX: centerX, endY: centerY - 200 },
        down: { startX: centerX, startY: centerY - 200, endX: centerX, endY: centerY + 200 },
        left: { startX: centerX + 200, startY: centerY, endX: centerX - 200, endY: centerY },
        right: { startX: centerX - 200, startY: centerY, endX: centerX + 200, endY: centerY },
      }

      const swipe = swipeActions[direction.toLowerCase()]
      if (!swipe) {
        throw new Error(`Invalid swipe direction: ${direction}`)
      }

      await this.driver.performActions([
        {
          type: "pointer",
          id: "finger1",
          parameters: { pointerType: "touch" },
          actions: [
            { type: "pointerMove", duration: 0, x: swipe.startX, y: swipe.startY },
            { type: "pointerDown" },
            { type: "pause", duration: 100 },
            { type: "pointerMove", duration: 1000, x: swipe.endX, y: swipe.endY },
            { type: "pointerUp" },
          ],
        },
      ])

      return { details: `Swiped ${direction}` }
    } catch (error) {
      throw new Error(`Swipe failed: ${error.message}`)
    }
  }

  async verifyText(target, expectedText) {
    try {
      const textToFind = expectedText || target
      console.log(`🔍 Verifying text: "${textToFind}"`)

      const element = await this.driver.$(`//*[contains(text(),"${textToFind}")]`)
      if (await element.isExisting()) {
        console.log(`✅ Text found: "${textToFind}"`)
        return { details: `Text verified: "${textToFind}"` }
      }

      throw new Error(`Text not found: "${textToFind}"`)
    } catch (error) {
      throw new Error(`Text verification failed: ${error.message}`)
    }
  }

  async takeScreenshot() {
    try {
      const screenshot = await this.driver.takeScreenshot()
      return `data:image/png;base64,${screenshot}`
    } catch (error) {
      console.warn("⚠️ Screenshot failed:", error.message)
      return null
    }
  }

  async closeSession() {
    try {
      if (this.driver) {
        console.log("🔄 Closing WebDriver session...")
        await this.driver.deleteSession()
        this.driver = null
        console.log("✅ WebDriver session closed")
      }
    } catch (error) {
      console.error("❌ Error closing WebDriver session:", error)
    }
  }
}

export default RealAppiumTestRunner
