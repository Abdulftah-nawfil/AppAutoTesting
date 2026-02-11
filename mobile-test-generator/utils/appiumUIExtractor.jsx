import { remote } from "webdriverio"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

export class AppiumUIExtractor {
  constructor() {
    this.driver = null
    this.appiumPort = 4723
    this.isAppiumRunning = false
  }

  async checkAppiumStatus() {
    try {
      const response = await fetch(`http://localhost:${this.appiumPort}/status`)
      return response.ok
    } catch (error) {
      return false
    }
  }

  async startLocalAppium() {
    try {
      console.log("Starting local Appium server...")

      // Check if already running
      if (await this.checkAppiumStatus()) {
        console.log("Appium is already running")
        this.isAppiumRunning = true
        return true
      }

      // Start Appium server
      const appiumProcess = exec(`appium --port ${this.appiumPort}`)

      // Wait for server to start
      let attempts = 0
      while (attempts < 30) {
        await new Promise((resolve) => setTimeout(resolve, 1000))
        if (await this.checkAppiumStatus()) {
          console.log("Appium server started successfully")
          this.isAppiumRunning = true
          return true
        }
        attempts++
      }

      throw new Error("Appium server failed to start within 30 seconds")
    } catch (error) {
      console.error("Error starting Appium:", error)
      throw error
    }
  }

  async getConnectedDevices() {
    try {
      // Get Android devices
      const { stdout } = await execAsync("adb devices")
      const lines = stdout.split("\n").slice(1)

      const devices = lines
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

      return devices
    } catch (error) {
      console.log("No Android devices found or ADB not available")
      return []
    }
  }

  async extractUIFromApp(appPath, fileName, packageName) {
    try {
      console.log("Starting UI extraction with local Appium...")

      // Start Appium if not running
      if (!this.isAppiumRunning) {
        await this.startLocalAppium()
      }

      // Get connected devices
      const devices = await this.getConnectedDevices()
      if (devices.length === 0) {
        throw new Error("No Android devices/emulators connected. Please connect a device or start an emulator.")
      }

      const device = devices[0] // Use first available device
      console.log(`Using device: ${device.id}`)

      // Extract package name from APK if needed
      const actualPackageName = await this.extractPackageNameFromAPK(appPath)

      // Install APK on device
      await this.installAPK(appPath, device.id)

      // Create WebDriver session
      const capabilities = {
        platformName: "Android",
        "appium:deviceName": device.id,
        "appium:appPackage": actualPackageName,
        "appium:appActivity": await this.getMainActivity(actualPackageName, device.id),
        "appium:automationName": "UiAutomator2",
        "appium:newCommandTimeout": 300,
        "appium:autoGrantPermissions": true,
        "appium:noReset": false,
      }

      this.driver = await remote({
        protocol: "http",
        hostname: "localhost",
        port: this.appiumPort,
        path: "/wd/hub",
        capabilities,
      })

      console.log("WebDriver session created, extracting UI...")

      // Wait for app to load
      await this.driver.pause(3000)

      // Get page source (UI hierarchy)
      const pageSource = await this.driver.getPageSource()

      // Parse UI hierarchy
      const uiHierarchy = await this.parseUIHierarchy(pageSource)

      // Get screenshot
      const screenshot = await this.driver.takeScreenshot()

      // Extract UI elements
      const elements = await this.extractUIElements()

      // Close session
      await this.driver.deleteSession()
      this.driver = null

      return {
        packageName: actualPackageName,
        uiHierarchy,
        elements,
        screenshot,
        deviceInfo: device,
        extractionMethod: "local-appium",
        timestamp: new Date().toISOString(),
      }
    } catch (error) {
      console.error("UI extraction error:", error)
      if (this.driver) {
        try {
          await this.driver.deleteSession()
        } catch (e) {
          console.error("Error closing driver:", e)
        }
      }
      throw error
    }
  }

  async extractPackageNameFromAPK(apkPath) {
    try {
      const { stdout } = await execAsync(`aapt dump badging "${apkPath}" | grep package`)
      const match = stdout.match(/name='([^']+)'/)
      return match ? match[1] : "com.example.app"
    } catch (error) {
      console.log("Could not extract package name, using default")
      return "com.example.app"
    }
  }

  async getMainActivity(packageName, deviceId) {
    try {
      const { stdout } = await execAsync(`adb -s ${deviceId} shell pm dump ${packageName} | grep -A 1 MAIN`)
      const match = stdout.match(/([a-zA-Z0-9.]+\/[a-zA-Z0-9.]+Activity)/)
      return match ? match[1] : `${packageName}/.MainActivity`
    } catch (error) {
      return `${packageName}/.MainActivity`
    }
  }

  async installAPK(apkPath, deviceId) {
    try {
      console.log(`Installing APK on device ${deviceId}...`)
      await execAsync(`adb -s ${deviceId} install -r "${apkPath}"`)
      console.log("APK installed successfully")
    } catch (error) {
      console.error("Error installing APK:", error)
      throw error
    }
  }

  async parseUIHierarchy(pageSource) {
    // Parse XML to extract UI structure
    const elements = []
    const xmlLines = pageSource.split("\n")

    for (const line of xmlLines) {
      if (line.includes("class=") && line.includes("resource-id=")) {
        const classMatch = line.match(/class="([^"]+)"/)
        const idMatch = line.match(/resource-id="([^"]+)"/)
        const textMatch = line.match(/text="([^"]+)"/)
        const boundsMatch = line.match(/bounds="([^"]+)"/)

        if (classMatch) {
          elements.push({
            class: classMatch[1],
            resourceId: idMatch ? idMatch[1] : null,
            text: textMatch ? textMatch[1] : null,
            bounds: boundsMatch ? boundsMatch[1] : null,
            clickable: line.includes('clickable="true"'),
            enabled: line.includes('enabled="true"'),
          })
        }
      }
    }

    return {
      totalElements: elements.length,
      clickableElements: elements.filter((e) => e.clickable).length,
      textElements: elements.filter((e) => e.text).length,
      elements: elements.slice(0, 50), // Limit for performance
    }
  }

  async extractUIElements() {
    try {
      const elements = []

      // Find common UI elements
      const buttons = await this.driver.$$("android.widget.Button")
      const editTexts = await this.driver.$$("android.widget.EditText")
      const textViews = await this.driver.$$("android.widget.TextView")
      const imageViews = await this.driver.$$("android.widget.ImageView")

      // Process buttons
      for (let i = 0; i < Math.min(buttons.length, 10); i++) {
        try {
          const button = buttons[i]
          const text = await button.getText()
          const resourceId = await button.getAttribute("resource-id")
          const bounds = await button.getLocation()

          elements.push({
            type: "button",
            text: text || "Button",
            resourceId,
            bounds,
            selector: resourceId
              ? `android=new UiSelector().resourceId("${resourceId}")`
              : `android=new UiSelector().text("${text}")`,
          })
        } catch (e) {
          console.log("Error processing button:", e.message)
        }
      }

      // Process input fields
      for (let i = 0; i < Math.min(editTexts.length, 5); i++) {
        try {
          const editText = editTexts[i]
          const hint = (await editText.getAttribute("hint")) || (await editText.getAttribute("content-desc"))
          const resourceId = await editText.getAttribute("resource-id")
          const bounds = await editText.getLocation()

          elements.push({
            type: "input",
            hint: hint || "Input Field",
            resourceId,
            bounds,
            selector: resourceId
              ? `android=new UiSelector().resourceId("${resourceId}")`
              : `android=new UiSelector().className("android.widget.EditText").instance(${i})`,
          })
        } catch (e) {
          console.log("Error processing input:", e.message)
        }
      }

      return elements
    } catch (error) {
      console.error("Error extracting UI elements:", error)
      return []
    }
  }

  generateTestCasesFromUIData(extractedData) {
    const testCases = []
    const elements = extractedData.elements || []

    // Generate login test if we find email/password fields
    const emailField = elements.find(
      (e) =>
        e.type === "input" && (e.hint?.toLowerCase().includes("email") || e.hint?.toLowerCase().includes("username")),
    )
    const passwordField = elements.find((e) => e.type === "input" && e.hint?.toLowerCase().includes("password"))
    const loginButton = elements.find(
      (e) =>
        e.type === "button" && (e.text?.toLowerCase().includes("login") || e.text?.toLowerCase().includes("sign in")),
    )

    if (emailField && passwordField && loginButton) {
      testCases.push({
        id: "login_test",
        title: "User Login Test",
        description: "Test user login functionality",
        priority: "High",
        steps: [
          "Launch the application",
          `Enter email in ${emailField.hint}`,
          `Enter password in ${passwordField.hint}`,
          `Tap ${loginButton.text} button`,
          "Verify successful login",
        ],
        appiumCode: this.generateAppiumTestCode("login_test", [
          { action: "input", element: emailField, value: "test@example.com" },
          { action: "input", element: passwordField, value: "password123" },
          { action: "click", element: loginButton },
        ]),
      })
    }

    // Generate button interaction tests
    elements
      .filter((e) => e.type === "button")
      .slice(0, 3)
      .forEach((button, index) => {
        testCases.push({
          id: `button_test_${index}`,
          title: `${button.text} Button Test`,
          description: `Test ${button.text} button functionality`,
          priority: "Medium",
          steps: ["Launch the application", `Tap ${button.text} button`, "Verify button response"],
          appiumCode: this.generateAppiumTestCode(`button_test_${index}`, [{ action: "click", element: button }]),
        })
      })

    return testCases
  }

  generateAppiumTestCode(testName, actions) {
    const setup = `const { remote } = require('webdriverio')

const capabilities = {
  platformName: 'Android',
  'appium:deviceName': 'Android Device',
  'appium:appPackage': '${this.packageName || "com.example.app"}',
  'appium:automationName': 'UiAutomator2',
  'appium:newCommandTimeout': 300
}

describe('${testName}', () => {
  let driver

  beforeAll(async () => {
    driver = await remote({
      protocol: 'http',
      hostname: 'localhost',
      port: 4723,
      path: '/wd/hub',
      capabilities
    })
  })

  afterAll(async () => {
    if (driver) {
      await driver.deleteSession()
    }
  })

  it('should execute ${testName}', async () => {
    await driver.pause(3000) // Wait for app to load
`

    const testSteps = actions
      .map((action, index) => {
        if (action.action === "input") {
          return `    
    // Enter text in ${action.element.hint}
    const inputElement${index} = await driver.$('${action.element.selector}')
    await inputElement${index}.setValue('${action.value}')`
        } else if (action.action === "click") {
          return `    
    // Click ${action.element.text || "element"}
    const clickElement${index} = await driver.$('${action.element.selector}')
    await clickElement${index}.click()`
        }
        return `    // Step ${index + 1}`
      })
      .join("\n")

    const teardown = `
    
    // Verify test completion
    await driver.pause(2000)
  })
})`

    return setup + testSteps + teardown
  }
}

export default AppiumUIExtractor
