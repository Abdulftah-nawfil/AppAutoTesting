import { NextResponse } from "next/server"
import AppiumManager from "../../../utils/appiumManager"

export async function POST(request) {
  const appiumManager = new AppiumManager()

  try {
    const { testCases, packageInfo, deviceInfo } = await request.json()

    if (!testCases || !packageInfo) {
      return NextResponse.json({ success: false, error: "Missing test cases or package info" }, { status: 400 })
    }

    console.log(`Executing ${testCases.length} test cases...`)

    // Ensure Appium is running
    if (!(await appiumManager.isAppiumRunning())) {
      await appiumManager.startAppiumServer()
    }

    // Get connected devices
    const devices = await appiumManager.getConnectedDevices()
    if (devices.length === 0) {
      throw new Error("No devices connected for test execution")
    }

    const device = devices[0]

    // Create WebDriver session
    const sessionResult = await appiumManager.createWebDriverSession(
      device.id,
      packageInfo.packageName,
      packageInfo.mainActivity,
    )

    const results = []

    // Execute each test case
    for (const testCase of testCases) {
      const startTime = Date.now()
      console.log(`Executing test: ${testCase.title}`)

      try {
        // Reset app state
        await sessionResult.driver.terminateApp(packageInfo.packageName)
        await sessionResult.driver.pause(1000)
        await sessionResult.driver.activateApp(packageInfo.packageName)
        await sessionResult.driver.pause(3000)

        // Execute test steps
        const testResult = await this.executeTestSteps(sessionResult.driver, testCase)

        const duration = Date.now() - startTime

        results.push({
          testId: testCase.id,
          title: testCase.title,
          status: testResult.success ? "passed" : "failed",
          message: testResult.message,
          duration,
          steps: testResult.steps,
          screenshot: testResult.screenshot,
          timestamp: new Date().toISOString(),
        })
      } catch (error) {
        const duration = Date.now() - startTime
        console.error(`Test ${testCase.title} failed:`, error)

        results.push({
          testId: testCase.id,
          title: testCase.title,
          status: "error",
          message: error.message,
          duration,
          timestamp: new Date().toISOString(),
        })
      }

      // Wait between tests
      await sessionResult.driver.pause(2000)
    }

    // Close session
    await appiumManager.closeSession()

    const summary = {
      totalTests: results.length,
      passed: results.filter((r) => r.status === "passed").length,
      failed: results.filter((r) => r.status === "failed").length,
      errors: results.filter((r) => r.status === "error").length,
      totalDuration: results.reduce((sum, r) => sum + r.duration, 0),
    }

    return NextResponse.json({
      success: true,
      results,
      summary,
      message: `Executed ${results.length} tests: ${summary.passed} passed, ${summary.failed} failed, ${summary.errors} errors`,
    })
  } catch (error) {
    console.error("Test execution error:", error)
    await appiumManager.closeSession()

    return NextResponse.json(
      {
        success: false,
        error: `Test execution failed: ${error.message}`,
        details: error.stack,
      },
      { status: 500 },
    )
  }
}

async function executeTestSteps(driver, testCase) {
  const steps = []
  let success = true
  let message = "Test completed successfully"

  try {
    // Parse and execute test elements
    if (testCase.elements && testCase.elements.length > 0) {
      for (const element of testCase.elements) {
        const stepStart = Date.now()

        try {
          if (element.action === "input" && element.resourceId) {
            // Input action
            const selector = `android=new UiSelector().resourceId("${element.resourceId}")`
            const inputElement = await driver.$(selector)

            if (await inputElement.isExisting()) {
              await inputElement.setValue(element.value || "test input")
              steps.push({
                action: "input",
                element: element.resourceId,
                value: element.value,
                status: "success",
                duration: Date.now() - stepStart,
              })
            } else {
              throw new Error(`Input element not found: ${element.resourceId}`)
            }
          } else if (element.action === "click" && element.resourceId) {
            // Click action
            const selector = `android=new UiSelector().resourceId("${element.resourceId}")`
            const clickElement = await driver.$(selector)

            if (await clickElement.isExisting()) {
              await clickElement.click()
              steps.push({
                action: "click",
                element: element.resourceId,
                status: "success",
                duration: Date.now() - stepStart,
              })
            } else {
              throw new Error(`Click element not found: ${element.resourceId}`)
            }
          }

          // Wait between actions
          await driver.pause(1000)
        } catch (stepError) {
          steps.push({
            action: element.action,
            element: element.resourceId,
            status: "failed",
            error: stepError.message,
            duration: Date.now() - stepStart,
          })
          success = false
          message = `Step failed: ${stepError.message}`
        }
      }
    } else {
      // Generic test execution
      await driver.pause(2000)
      steps.push({
        action: "generic",
        status: "success",
        message: "Generic test execution completed",
      })
    }

    // Take final screenshot
    const screenshot = await driver.takeScreenshot()

    return {
      success,
      message,
      steps,
      screenshot,
    }
  } catch (error) {
    return {
      success: false,
      message: error.message,
      steps,
    }
  }
}
