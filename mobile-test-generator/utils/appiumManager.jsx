import { exec, spawn } from "child_process"
import { promisify } from "util"
import fs from "fs/promises"
import path from "path"

const execAsync = promisify(exec)

export class AppiumManager {
  constructor() {
    this.appiumProcess = null
    this.appiumPort = 4723
    this.isRunning = false
    this.driver = null
  }

  async startAppiumServer() {
    try {
      console.log("Checking if Appium server is running...")

      // Check if Appium is already running
      if (await this.isAppiumRunning()) {
        console.log("Appium server is already running")
        this.isRunning = true
        return { success: true, message: "Appium server already running" }
      }

      console.log("Starting Appium server...")

      // Start Appium server
      this.appiumProcess = spawn("appium", ["--port", this.appiumPort.toString(), "--log-level", "error"], {
        stdio: ["pipe", "pipe", "pipe"],
        detached: false,
      })

      return new Promise((resolve, reject) => {
        let serverStarted = false
        const timeout = setTimeout(() => {
          if (!serverStarted) {
            reject(new Error("Appium server failed to start within 30 seconds"))
          }
        }, 30000)

        this.appiumProcess.stdout.on("data", (data) => {
          const output = data.toString()
          console.log("Appium stdout:", output)

          if (
            (output.includes("Appium REST http interface listener started") || output.includes("Welcome to Appium")) &&
            !serverStarted
          ) {
            serverStarted = true
            this.isRunning = true
            clearTimeout(timeout)
            console.log("Appium server started successfully")
            resolve({ success: true, message: "Appium server started successfully" })
          }
        })

        this.appiumProcess.stderr.on("data", (data) => {
          const error = data.toString()
          console.log("Appium stderr:", error)
          // Don't reject on stderr as Appium logs warnings there
        })

        this.appiumProcess.on("error", (error) => {
          console.error("Failed to start Appium:", error)
          clearTimeout(timeout)
          if (!serverStarted) {
            reject(new Error(`Failed to start Appium: ${error.message}`))
          }
        })

        this.appiumProcess.on("close", (code) => {
          console.log(`Appium process exited with code ${code}`)
          this.isRunning = false
          this.appiumProcess = null
        })
      })
    } catch (error) {
      console.error("Error starting Appium server:", error)
      throw error
    }
  }

  async stopAppiumServer() {
    if (this.appiumProcess) {
      this.appiumProcess.kill("SIGTERM")
      this.appiumProcess = null
      this.isRunning = false
      console.log("Appium server stopped")
      return { success: true, message: "Appium server stopped" }
    }
    return { success: true, message: "Appium server was not running" }
  }

  async isAppiumRunning() {
    try {
      const response = await fetch(`http://localhost:${this.appiumPort}/status`, {
        method: "GET",
        timeout: 5000,
      })
      return response.ok
    } catch (error) {
      return false
    }
  }

  async getConnectedDevices() {
    try {
      const { stdout } = await execAsync("adb devices")
      const lines = stdout.split("\n").slice(1)

      const devices = lines
        .filter((line) => line.trim() && !line.includes("offline") && line.includes("device"))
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

      console.log("Connected devices:", devices)
      return devices
    } catch (error) {
      console.log("Error getting devices:", error.message)
      return []
    }
  }

  async extractPackageInfo(apkPath) {
    try {
      console.log("Extracting package info from APK...")
      const { stdout } = await execAsync(`aapt dump badging "${apkPath}"`)

      const packageMatch = stdout.match(/package: name='([^']+)'/)
      const activityMatch = stdout.match(/launchable-activity: name='([^']+)'/)

      const packageName = packageMatch ? packageMatch[1] : null
      const mainActivity = activityMatch ? activityMatch[1] : null

      if (!packageName) {
        throw new Error("Could not extract package name from APK")
      }

      console.log(`Extracted package: ${packageName}, activity: ${mainActivity}`)
      return { packageName, mainActivity }
    } catch (error) {
      console.error("Error extracting package info:", error)
      throw new Error(`Failed to extract package info: ${error.message}`)
    }
  }

  async installAPK(apkPath, deviceId) {
    try {
      console.log(`Installing APK on device ${deviceId}...`)
      await execAsync(`adb -s ${deviceId} install -r "${apkPath}"`)
      console.log("APK installed successfully")
      return { success: true, message: "APK installed successfully" }
    } catch (error) {
      console.error("Error installing APK:", error)
      throw new Error(`Failed to install APK: ${error.message}`)
    }
  }

  async createWebDriverSession(deviceId, packageName, mainActivity) {
    try {
      console.log("Creating WebDriver session...")

      const { remote } = await import("webdriverio")

      const capabilities = {
        platformName: "Android",
        "appium:deviceName": deviceId,
        "appium:appPackage": packageName,
        "appium:appActivity": mainActivity || `${packageName}/.MainActivity`,
        "appium:automationName": "UiAutomator2",
        "appium:newCommandTimeout": 300,
        "appium:autoGrantPermissions": true,
        "appium:noReset": false,
        "appium:ensureWebviewsHavePages": true,
        "appium:nativeWebScreenshot": true,
        "appium:connectHardwareKeyboard": true,
      }

      this.driver = await remote({
        protocol: "http",
        hostname: "localhost",
        port: this.appiumPort,
        path: "/wd/hub",
        capabilities,
        logLevel: "error",
      })

      console.log("WebDriver session created successfully")
      return { success: true, driver: this.driver }
    } catch (error) {
      console.error("Error creating WebDriver session:", error)
      throw new Error(`Failed to create WebDriver session: ${error.message}`)
    }
  }

  async extractRealUIStructure(driver) {
    try {
      console.log("Extracting real UI structure...")

      // Wait for app to fully load
      await driver.pause(5000)

      // Get page source (XML hierarchy)
      const pageSource = await driver.getPageSource()

      // Take screenshot
      const screenshot = await driver.takeScreenshot()

      // Get all elements
      const allElements = await driver.$$("*")
      console.log(`Found ${allElements.length} total elements`)

      // Extract detailed element information
      const uiElements = []
      const maxElements = Math.min(allElements.length, 50) // Limit for performance

      for (let i = 0; i < maxElements; i++) {
        try {
          const element = allElements[i]
          const tagName = await element.getTagName()
          const text = await element.getText()
          const isDisplayed = await element.isDisplayed()
          const isEnabled = await element.isEnabled()
          const isClickable = await element.isClickable()

          let resourceId = null
          let contentDesc = null
          let className = null

          try {
            resourceId = await element.getAttribute("resource-id")
            contentDesc = await element.getAttribute("content-desc")
            className = await element.getAttribute("class")
          } catch (attrError) {
            // Some attributes might not be available
          }

          if (isDisplayed && (text || resourceId || contentDesc || isClickable)) {
            uiElements.push({
              index: i,
              tagName,
              text: text || "",
              resourceId: resourceId || "",
              contentDesc: contentDesc || "",
              className: className || tagName,
              isDisplayed,
              isEnabled,
              isClickable,
              bounds: await this.getElementBounds(element),
            })
          }
        } catch (elementError) {
          console.log(`Error processing element ${i}:`, elementError.message)
        }
      }

      // Parse XML for additional structure info
      const xmlStructure = this.parseXMLStructure(pageSource)

      const uiStructure = {
        totalElements: allElements.length,
        extractedElements: uiElements.length,
        clickableElements: uiElements.filter((e) => e.isClickable).length,
        inputElements: uiElements.filter((e) => e.className.includes("EditText")).length,
        buttonElements: uiElements.filter((e) => e.className.includes("Button")).length,
        textElements: uiElements.filter((e) => e.text && e.text.length > 0).length,
        elements: uiElements,
        xmlStructure,
        screenshot,
        extractionTimestamp: new Date().toISOString(),
      }

      console.log("UI structure extracted successfully:", {
        totalElements: uiStructure.totalElements,
        extractedElements: uiStructure.extractedElements,
        clickableElements: uiStructure.clickableElements,
      })

      return uiStructure
    } catch (error) {
      console.error("Error extracting UI structure:", error)
      throw new Error(`Failed to extract UI structure: ${error.message}`)
    }
  }

  async getElementBounds(element) {
    try {
      const location = await element.getLocation()
      const size = await element.getSize()
      return {
        x: location.x,
        y: location.y,
        width: size.width,
        height: size.height,
      }
    } catch (error) {
      return { x: 0, y: 0, width: 0, height: 0 }
    }
  }

  parseXMLStructure(pageSource) {
    const structure = {
      activities: [],
      layouts: [],
      inputFields: [],
      buttons: [],
      navigation: [],
    }

    // Extract activities
    const activityMatches = pageSource.match(/class="[^"]*Activity[^"]*"/g)
    if (activityMatches) {
      structure.activities = [...new Set(activityMatches.map((match) => match.replace(/class="|"/g, "")))]
    }

    // Extract input fields
    const inputMatches = pageSource.match(/<[^>]*EditText[^>]*>/g)
    if (inputMatches) {
      inputMatches.forEach((match) => {
        const resourceId = match.match(/resource-id="([^"]*)"/)
        const hint = match.match(/hint="([^"]*)"/)
        structure.inputFields.push({
          resourceId: resourceId ? resourceId[1] : null,
          hint: hint ? hint[1] : null,
          type: "EditText",
        })
      })
    }

    // Extract buttons
    const buttonMatches = pageSource.match(/<[^>]*Button[^>]*>/g)
    if (buttonMatches) {
      buttonMatches.forEach((match) => {
        const resourceId = match.match(/resource-id="([^"]*)"/)
        const text = match.match(/text="([^"]*)"/)
        structure.buttons.push({
          resourceId: resourceId ? resourceId[1] : null,
          text: text ? text[1] : null,
          type: "Button",
        })
      })
    }

    return structure
  }

  async saveUIStructureToFile(uiStructure, fileName) {
    try {
      const uploadsDir = path.join(process.cwd(), "uploads")
      await fs.mkdir(uploadsDir, { recursive: true })

      const jsonFileName = fileName.replace(/\.(apk|ipa)$/, "_ui_structure.json")
      const filePath = path.join(uploadsDir, jsonFileName)

      await fs.writeFile(filePath, JSON.stringify(uiStructure, null, 2))
      console.log(`UI structure saved to: ${filePath}`)

      return { success: true, filePath, fileName: jsonFileName }
    } catch (error) {
      console.error("Error saving UI structure:", error)
      throw new Error(`Failed to save UI structure: ${error.message}`)
    }
  }

  async closeSession() {
    if (this.driver) {
      try {
        await this.driver.deleteSession()
        this.driver = null
        console.log("WebDriver session closed")
      } catch (error) {
        console.error("Error closing WebDriver session:", error)
      }
    }
  }
}

export default AppiumManager
