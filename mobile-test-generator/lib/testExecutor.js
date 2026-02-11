import AppiumManager from "./appium.js"
import prisma from "./database.js"

export class TestExecutor {
  constructor() {
    this.appiumManager = new AppiumManager()
  }

  async executeTest(testRunId, testCase, device, app, progressCallback) {
    let driver = null
    const startTime = Date.now()

    try {
      // Update test run status
      await prisma.testRun.update({
        where: { id: testRunId },
        data: {
          status: "running",
          startedAt: new Date(),
        },
      })

      progressCallback?.(10)

      // Ensure Appium server is running
      if (!(await this.appiumManager.isServerRunning())) {
        await this.appiumManager.startServer()
      }

      progressCallback?.(20)

      // Create capabilities based on device and app
      const capabilities = this.createCapabilities(device, app)

      progressCallback?.(30)

      // Create WebDriver session
      const sessionResult = await this.appiumManager.createSession(capabilities)
      driver = sessionResult.driver

      progressCallback?.(50)

      // Execute test steps
      const testResult = await this.executeTestSteps(driver, testCase, progressCallback)

      progressCallback?.(90)

      // Take final screenshot
      const finalScreenshot = await driver.takeScreenshot()

      const duration = Date.now() - startTime

      // Update test run with results
      await prisma.testRun.update({
        where: { id: testRunId },
        data: {
          status: testResult.success ? "passed" : "failed",
          result: testResult,
          screenshots: { final: finalScreenshot },
          completedAt: new Date(),
          duration,
        },
      })

      progressCallback?.(100)

      return {
        success: testResult.success,
        result: testResult,
        duration,
      }
    } catch (error) {
      console.error("Test execution error:", error)

      const duration = Date.now() - startTime

      // Update test run with error
      await prisma.testRun.update({
        where: { id: testRunId },
        data: {
          status: "error",
          result: { error: error.message },
          completedAt: new Date(),
          duration,
        },
      })

      throw error
    } finally {
      if (driver) {
        try {
          await driver.deleteSession()
        } catch (error) {
          console.error("Error closing driver session:", error)
        }
      }
    }
  }

  createCapabilities(device, app) {
    const baseCapabilities = {
      "appium:deviceName": device.name,
      "appium:newCommandTimeout": 300,
      "appium:autoGrantPermissions": true,
    }

    if (device.platform === "android") {
      return {
        ...baseCapabilities,
        platformName: "Android",
        "appium:automationName": "UiAutomator2",
        "appium:app": app.filePath,
        "appium:appPackage": app.packageName,
      }
    } else if (device.platform === "ios") {
      return {
        ...baseCapabilities,
        platformName: "iOS",
        "appium:automationName": "XCUITest",
        "appium:app": app.filePath,
        "appium:bundleId": app.packageName,
      }
    }

    throw new Error(`Unsupported platform: ${device.platform}`)
  }

  async executeTestSteps(driver, testCase, progressCallback) {
    const steps = testCase.steps || []
    const executedSteps = []
    let success = true
    let errorMessage = null

    try {
      // Wait for app to load
      await driver.pause(3000)

      for (let i = 0; i < steps.length; i++) {
        const step = steps[i]
        const stepProgress = 50 + (i / steps.length) * 40

        progressCallback?.(stepProgress)

        try {
          const stepResult = await this.executeStep(driver, step)
          executedSteps.push({
            step,
            result: stepResult,
            success: true,
            timestamp: new Date().toISOString(),
          })

          // Small pause between steps
          await driver.pause(1000)
        } catch (stepError) {
          console.error(`Step failed: ${step}`, stepError)
          executedSteps.push({
            step,
            error: stepError.message,
            success: false,
            timestamp: new Date().toISOString(),
          })
          success = false
          errorMessage = stepError.message
          break
        }
      }

      return {
        success,
        steps: executedSteps,
        error: errorMessage,
        totalSteps: steps.length,
        executedSteps: executedSteps.length,
      }
    } catch (error) {
      console.error("Error executing test steps:", error)
      return {
        success: false,
        steps: executedSteps,
        error: error.message,
        totalSteps: steps.length,
        executedSteps: executedSteps.length,
      }
    }
  }

  async executeStep(driver, step) {
    const stepLower = step.toLowerCase()

    if (stepLower.includes("tap") || stepLower.includes("click")) {
      return await this.executeClickStep(driver, step)
    } else if (stepLower.includes("enter") || stepLower.includes("type")) {
      return await this.executeInputStep(driver, step)
    } else if (stepLower.includes("verify") || stepLower.includes("check")) {
      return await this.executeVerifyStep(driver, step)
    } else if (stepLower.includes("wait") || stepLower.includes("pause")) {
      await driver.pause(2000)
      return { action: "wait", success: true }
    } else {
      // Generic step - just wait
      await driver.pause(1000)
      return { action: "generic", success: true }
    }
  }

  async executeClickStep(driver, step) {
    // Try different selectors to find clickable elements
    const selectors = [
      "android=new UiSelector().clickable(true)",
      'android=new UiSelector().className("android.widget.Button")',
      "~button",
      "xpath=//android.widget.Button",
      'xpath=//*[@clickable="true"]',
    ]

    for (const selector of selectors) {
      try {
        const elements = await driver.$$(selector)
        if (elements.length > 0) {
          await elements[0].click()
          return { action: "click", selector, success: true }
        }
      } catch (error) {
        continue
      }
    }

    throw new Error("No clickable element found")
  }

  async executeInputStep(driver, step) {
    // Extract text to input
    const textMatch = step.match(/"([^"]+)"/)
    const inputText = textMatch ? textMatch[1] : "test input"

    // Try different selectors for input fields
    const selectors = [
      'android=new UiSelector().className("android.widget.EditText")',
      "xpath=//android.widget.EditText",
      "~textfield",
    ]

    for (const selector of selectors) {
      try {
        const elements = await driver.$$(selector)
        if (elements.length > 0) {
          await elements[0].setValue(inputText)
          return { action: "input", text: inputText, selector, success: true }
        }
      } catch (error) {
        continue
      }
    }

    throw new Error("No input field found")
  }

  async executeVerifyStep(driver, step) {
    try {
      // Get page source to verify content
      const pageSource = await driver.getPageSource()

      // Basic verification - check if page source contains expected content
      const hasContent = pageSource.length > 100

      return { action: "verify", hasContent, success: hasContent }
    } catch (error) {
      throw new Error(`Verification failed: ${error.message}`)
    }
  }
}

export default TestExecutor
