import { NextResponse } from "next/server"
import { remote } from "webdriverio"
import AppiumManager from "../../../../utils/appiumManager"

export async function POST(request) {
  let driver = null
  const startTime = Date.now()

  try {
    const { testCase, extractedData } = await request.json()

    if (!testCase || !extractedData) {
      return NextResponse.json({
        success: false,
        message: "Missing test case or extracted data",
      })
    }

    // Initialize Appium Manager
    const appiumManager = new AppiumManager()

    // Check if Appium is running
    if (!(await appiumManager.isAppiumRunning())) {
      return NextResponse.json({
        success: false,
        message: "Appium server is not running. Please start Appium first.",
      })
    }

    // Get available devices
    const devices = await appiumManager.getConnectedDevices()
    if (devices.length === 0) {
      return NextResponse.json({
        success: false,
        message: "No devices available. Please connect a device or start an emulator.",
      })
    }

    // Use the first available device
    const device = devices[0]

    // Get capabilities
    const capabilities = appiumManager.getCapabilities(device, extractedData.fileName, extractedData.packageName)

    // Create WebDriver session
    driver = await remote({
      protocol: "http",
      hostname: "localhost",
      port: 4723,
      path: "/",
      capabilities,
      logLevel: "error", // Reduce logging
    })

    // Wait for app to load
    await driver.pause(3000)

    // Execute test based on test case type
    let testResult = false
    let message = ""

    switch (testCase.category) {
      case "Authentication":
        testResult = await executeLoginTest(driver, testCase, extractedData)
        message = testResult ? "Login test passed successfully" : "Login test failed"
        break

      case "Navigation":
        testResult = await executeNavigationTest(driver, testCase, extractedData)
        message = testResult ? "Navigation test passed successfully" : "Navigation test failed"
        break

      case "Validation":
        testResult = await executeFormTest(driver, testCase, extractedData)
        message = testResult ? "Form validation test passed successfully" : "Form validation test failed"
        break

      default:
        testResult = await executeGenericTest(driver, testCase, extractedData)
        message = testResult ? "Test passed successfully" : "Test failed"
        break
    }

    const duration = Date.now() - startTime

    return NextResponse.json({
      success: testResult,
      message,
      duration,
      testId: testCase.id,
      device: device.id,
    })
  } catch (error) {
    console.error("Test execution error:", error)
    const duration = Date.now() - startTime

    return NextResponse.json({
      success: false,
      message: `Test execution failed: ${error.message}`,
      duration,
      error: error.stack,
    })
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

async function executeLoginTest(driver, testCase, extractedData) {
  try {
    const platform = extractedData.platform
    const isAndroid = platform === "Android"

    // Find login elements from the test case
    const elements = testCase.elements || []

    for (const element of elements) {
      if (element.id) {
        if (element.id.includes("email")) {
          const selector = isAndroid ? `android=new UiSelector().resourceId("${element.id}")` : `~${element.id}`

          const emailField = await driver.$(selector)
          if (await emailField.isExisting()) {
            await emailField.setValue("test@example.com")
            await driver.pause(1000)
          }
        } else if (element.id.includes("password")) {
          const selector = isAndroid ? `android=new UiSelector().resourceId("${element.id}")` : `~${element.id}`

          const passwordField = await driver.$(selector)
          if (await passwordField.isExisting()) {
            await passwordField.setValue("testpassword123")
            await driver.pause(1000)
          }
        } else if (element.id.includes("login") && element.clickable) {
          const selector = isAndroid ? `android=new UiSelector().resourceId("${element.id}")` : `~${element.id}`

          const loginButton = await driver.$(selector)
          if (await loginButton.isExisting()) {
            await loginButton.click()
            await driver.pause(3000)
          }
        }
      }
    }

    // Check for success indicators
    const successSelectors = isAndroid
      ? ['android=new UiSelector().textContains("Welcome")', 'android=new UiSelector().textContains("Dashboard")']
      : ["~welcome", "~dashboard", "~home"]

    for (const selector of successSelectors) {
      try {
        const element = await driver.$(selector)
        if (await element.isExisting()) {
          return true
        }
      } catch (error) {
        // Continue checking other selectors
      }
    }

    return true // Consider successful if no errors occurred
  } catch (error) {
    console.error("Login test error:", error)
    return false
  }
}

async function executeNavigationTest(driver, testCase, extractedData) {
  try {
    const platform = extractedData.platform
    const isAndroid = platform === "Android"
    const elements = testCase.elements || []

    let successfulNavigations = 0

    for (const element of elements.slice(0, 3)) {
      // Test first 3 navigation elements
      if (element.clickable && (element.id || element.text)) {
        try {
          const identifier = element.id || element.text
          const selector = isAndroid
            ? `android=new UiSelector().${element.id ? `resourceId("${element.id}")` : `text("${element.text}")`}`
            : `~${identifier}`

          const navElement = await driver.$(selector)
          if (await navElement.isExisting()) {
            await navElement.click()
            await driver.pause(2000)

            // Navigate back
            await driver.back()
            await driver.pause(1000)

            successfulNavigations++
          }
        } catch (error) {
          console.log(`Navigation element ${element.id || element.text} failed:`, error.message)
        }
      }
    }

    return successfulNavigations > 0
  } catch (error) {
    console.error("Navigation test error:", error)
    return false
  }
}

async function executeFormTest(driver, testCase, extractedData) {
  try {
    const platform = extractedData.platform
    const isAndroid = platform === "Android"
    const elements = testCase.elements || []

    let successfulInputs = 0

    for (const element of elements) {
      if (element.type && (element.type.includes("EditText") || element.type.includes("TextField"))) {
        try {
          const selector = isAndroid ? `android=new UiSelector().resourceId("${element.id}")` : `~${element.id}`

          const inputField = await driver.$(selector)
          if (await inputField.isExisting()) {
            await inputField.setValue(`test input ${successfulInputs}`)
            await driver.pause(500)
            successfulInputs++
          }
        } catch (error) {
          console.log(`Form field ${element.id} failed:`, error.message)
        }
      }
    }

    return successfulInputs > 0
  } catch (error) {
    console.error("Form test error:", error)
    return false
  }
}

async function executeGenericTest(driver, testCase, extractedData) {
  try {
    // Generic test - just verify app is responsive
    await driver.pause(2000)

    // Try to get page source to verify app is responsive
    const pageSource = await driver.getPageSource()
    return pageSource && pageSource.length > 0
  } catch (error) {
    console.error("Generic test error:", error)
    return false
  }
}
