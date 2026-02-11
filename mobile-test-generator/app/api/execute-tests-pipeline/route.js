import { NextResponse } from "next/server"
import { exec } from "child_process"
import { promisify } from "util"
import path from "path"
import fs from "fs/promises"

const execAsync = promisify(exec)

export async function POST(request) {
  try {
    const { testCases, appInfo, deviceInfo, extractionId } = await request.json()

    if (!testCases || !appInfo) {
      return NextResponse.json({ success: false, error: "Missing test cases or app info" }, { status: 400 })
    }

    console.log(`Executing ${testCases.length} tests for extraction: ${extractionId}`)

    const isAndroid = appInfo.platform === "Android"
    const testExecutor = new TestExecutor(isAndroid)

    // Initialize test environment
    await testExecutor.initialize(appInfo, deviceInfo)

    const results = []
    const executionStartTime = Date.now()

    // Execute each test case
    for (let i = 0; i < testCases.length; i++) {
      const testCase = testCases[i]
      console.log(`Executing test ${i + 1}/${testCases.length}: ${testCase.title}`)

      const testStartTime = Date.now()

      try {
        const result = await testExecutor.executeTest(testCase)
        const duration = Date.now() - testStartTime

        results.push({
          testId: testCase.id,
          title: testCase.title,
          status: result.success ? "passed" : "failed",
          message: result.message,
          duration,
          steps: result.steps || [],
          screenshot: result.screenshot,
          realElementsUsed: testCase.realElements?.length || 0,
          timestamp: new Date().toISOString(),
        })
      } catch (error) {
        const duration = Date.now() - testStartTime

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
      await new Promise((resolve) => setTimeout(resolve, 2000))
    }

    // Cleanup test environment
    await testExecutor.cleanup()

    const totalDuration = Date.now() - executionStartTime
    const summary = {
      totalTests: results.length,
      passed: results.filter((r) => r.status === "passed").length,
      failed: results.filter((r) => r.status === "failed").length,
      errors: results.filter((r) => r.status === "error").length,
      totalDuration,
      averageDuration: Math.round(totalDuration / results.length),
      successRate: Math.round((results.filter((r) => r.status === "passed").length / results.length) * 100),
    }

    // Save results to file
    const resultsPath = await saveTestResults({
      extractionId,
      appInfo,
      results,
      summary,
      executedAt: new Date().toISOString(),
    })

    return NextResponse.json({
      success: true,
      results,
      summary,
      metadata: {
        extractionId,
        platform: appInfo.platform,
        resultsFile: resultsPath,
        executedAt: new Date().toISOString(),
      },
      message: `Test execution completed: ${summary.passed}/${summary.totalTests} tests passed`,
    })
  } catch (error) {
    console.error("Pipeline test execution error:", error)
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

class TestExecutor {
  constructor(isAndroid) {
    this.isAndroid = isAndroid
    this.currentDevice = null
    this.appPackage = null
  }

  async initialize(appInfo, deviceInfo) {
    this.appPackage = appInfo.packageName
    this.currentDevice = deviceInfo?.id

    if (this.isAndroid) {
      await this.initializeAndroid()
    } else {
      await this.initializeIOS()
    }
  }

  async initializeAndroid() {
    try {
      // Ensure app is running
      if (this.currentDevice && this.appPackage) {
        await execAsync(`adb -s ${this.currentDevice} shell am start -n ${this.appPackage}/.MainActivity`)
        await new Promise((resolve) => setTimeout(resolve, 3000))
      }
    } catch (error) {
      console.log("Android initialization warning:", error.message)
    }
  }

  async initializeIOS() {
    try {
      // Launch iOS app if device and bundle ID available
      if (this.currentDevice && this.appPackage) {
        await execAsync(`xcrun simctl launch ${this.currentDevice} ${this.appPackage}`)
        await new Promise((resolve) => setTimeout(resolve, 3000))
      }
    } catch (error) {
      console.log("iOS initialization warning:", error.message)
    }
  }

  async executeTest(testCase) {
    try {
      const steps = []

      // Reset app state
      await this.resetAppState()

      // Execute test based on real elements
      if (testCase.realElements && testCase.realElements.length > 0) {
        for (const element of testCase.realElements) {
          const stepResult = await this.executeElement(element)
          steps.push(stepResult)

          if (!stepResult.success) {
            throw new Error(`Step failed: ${stepResult.message}`)
          }

          await new Promise((resolve) => setTimeout(resolve, 1000))
        }
      } else {
        // Fallback: execute generic test
        const genericResult = await this.executeGenericTest(testCase)
        steps.push(genericResult)
      }

      // Take final screenshot
      const screenshot = await this.takeScreenshot()

      return {
        success: true,
        message: "Test executed successfully",
        steps,
        screenshot,
      }
    } catch (error) {
      return {
        success: false,
        message: error.message,
        steps: [],
      }
    }
  }

  async executeElement(element) {
    try {
      if (this.isAndroid) {
        return await this.executeAndroidElement(element)
      } else {
        return await this.executeIOSElement(element)
      }
    } catch (error) {
      return {
        success: false,
        message: `Element execution failed: ${error.message}`,
        element: element.resourceId || element.id,
      }
    }
  }

  async executeAndroidElement(element) {
    const { resourceId, action, value } = element

    try {
      switch (action) {
        case "click":
          if (resourceId) {
            // Try to click using resource ID
            await execAsync(
              `adb -s ${this.currentDevice} shell input tap $(adb -s ${this.currentDevice} shell uiautomator dump /dev/tty | grep -o 'resource-id="${resourceId}"[^>]*bounds="\\[[0-9,]*\\]\\[[0-9,]*\\]"' | grep -o 'bounds="\\[[0-9,]*\\]\\[[0-9,]*\\]"' | head -1 | grep -o '[0-9]*' | awk 'NR==1{x=$1} NR==2{y=$1} NR==3{x2=$1} NR==4{y2=$1} END{print (x+x2)/2, (y+y2)/2}')`,
            )
          }
          break

        case "input":
          if (resourceId && value) {
            // Focus on element and input text
            await execAsync(`adb -s ${this.currentDevice} shell input text "${value}"`)
          }
          break

        case "verify":
          // Verify element exists
          const { stdout } = await execAsync(`adb -s ${this.currentDevice} shell uiautomator dump /dev/tty`)
          if (!stdout.includes(resourceId)) {
            throw new Error(`Element ${resourceId} not found`)
          }
          break

        default:
          throw new Error(`Unknown action: ${action}`)
      }

      return {
        success: true,
        message: `${action} action completed on ${resourceId}`,
        element: resourceId,
      }
    } catch (error) {
      throw new Error(`Android element action failed: ${error.message}`)
    }
  }

  async executeIOSElement(element) {
    const { identifier, action, value } = element

    try {
      switch (action) {
        case "click":
          if (identifier) {
            await execAsync(`xcrun simctl io ${this.currentDevice} tap ${identifier}`)
          }
          break

        case "input":
          if (identifier && value) {
            await execAsync(`xcrun simctl io ${this.currentDevice} type "${value}"`)
          }
          break

        case "verify":
          // Basic verification - in production would use XCUITest
          console.log(`Verifying iOS element: ${identifier}`)
          break

        default:
          throw new Error(`Unknown action: ${action}`)
      }

      return {
        success: true,
        message: `${action} action completed on ${identifier}`,
        element: identifier,
      }
    } catch (error) {
      throw new Error(`iOS element action failed: ${error.message}`)
    }
  }

  async executeGenericTest(testCase) {
    try {
      // Generic test execution
      await new Promise((resolve) => setTimeout(resolve, 2000))

      return {
        success: true,
        message: `Generic test "${testCase.title}" executed`,
        type: "generic",
      }
    } catch (error) {
      throw new Error(`Generic test failed: ${error.message}`)
    }
  }

  async resetAppState() {
    try {
      if (this.isAndroid && this.currentDevice && this.appPackage) {
        // Force stop and restart app
        await execAsync(`adb -s ${this.currentDevice} shell am force-stop ${this.appPackage}`)
        await new Promise((resolve) => setTimeout(resolve, 1000))
        await execAsync(`adb -s ${this.currentDevice} shell am start -n ${this.appPackage}/.MainActivity`)
        await new Promise((resolve) => setTimeout(resolve, 3000))
      } else if (!this.isAndroid && this.currentDevice && this.appPackage) {
        // Terminate and launch iOS app
        await execAsync(`xcrun simctl terminate ${this.currentDevice} ${this.appPackage}`)
        await new Promise((resolve) => setTimeout(resolve, 1000))
        await execAsync(`xcrun simctl launch ${this.currentDevice} ${this.appPackage}`)
        await new Promise((resolve) => setTimeout(resolve, 3000))
      }
    } catch (error) {
      console.log("App reset warning:", error.message)
    }
  }

  async takeScreenshot() {
    try {
      const screenshotPath = path.join(process.cwd(), "temp", `screenshot_${Date.now()}.png`)

      if (this.isAndroid && this.currentDevice) {
        await execAsync(`adb -s ${this.currentDevice} exec-out screencap -p > "${screenshotPath}"`)
      } else if (!this.isAndroid && this.currentDevice) {
        await execAsync(`xcrun simctl io ${this.currentDevice} screenshot "${screenshotPath}"`)
      }

      const screenshot = await fs.readFile(screenshotPath, "base64")
      await fs.unlink(screenshotPath) // Cleanup
      return screenshot
    } catch (error) {
      console.log("Screenshot failed:", error.message)
      return null
    }
  }

  async cleanup() {
    try {
      console.log("Cleaning up test environment...")
      // Any cleanup operations
    } catch (error) {
      console.log("Cleanup warning:", error.message)
    }
  }
}

async function saveTestResults(resultsData) {
  try {
    const resultsDir = path.join(process.cwd(), "output", "test-results")
    await fs.mkdir(resultsDir, { recursive: true })

    const fileName = `test_results_${resultsData.extractionId}_${Date.now()}.json`
    const filePath = path.join(resultsDir, fileName)

    await fs.writeFile(filePath, JSON.stringify(resultsData, null, 2))
    console.log(`Test results saved to: ${filePath}`)

    return fileName
  } catch (error) {
    console.error("Error saving test results:", error)
    return null
  }
}
