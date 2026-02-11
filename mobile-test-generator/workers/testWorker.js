import { Worker } from "bullmq"
import IORedis from "ioredis"
import { remote } from "webdriverio"
import prisma from "../lib/database.js"

const connection = new IORedis(process.env.REDIS_URL || "redis://localhost:6379")

console.log("Starting test worker...")

const worker = new Worker(
  "test-execution",
  async (job) => {
    if (job.name === "execute-sequential-test") {
      return await handleSequentialTest(job)
    } else {
      return await handleRegularTest(job)
    }
  },
  { connection },
)

async function handleSequentialTest(job) {
  const { executionId, testCaseId, deviceId, projectId, sequenceIndex, totalInSequence } = job.data
  const driver = null

  try {
    console.log(
      `🔄 Sequential Test ${sequenceIndex + 1}/${totalInSequence} (${executionId}): Starting test case ${testCaseId}`,
    )

    // Update job progress
    await job.updateProgress(10)

    // Get test case details
    const testCase = await prisma.testCase.findUnique({
      where: { id: testCaseId },
      include: {
        app: true,
        project: true,
      },
    })

    if (!testCase) {
      throw new Error(`Test case not found: ${testCaseId}`)
    }

    // Get device details
    const device = await prisma.device.findUnique({
      where: { id: deviceId },
    })

    if (!device) {
      throw new Error(`Device not found: ${deviceId}`)
    }

    // Create test run record
    const testRun = await prisma.testRun.create({
      data: {
        testCaseId: testCaseId,
        deviceId: deviceId,
        projectId: projectId,
        status: "running",
        startedAt: new Date(),
        result: JSON.stringify({
          message: `Sequential execution ${sequenceIndex + 1}/${totalInSequence}`,
          executionId: executionId,
          sequenceIndex: sequenceIndex,
        }),
      },
    })

    await job.updateProgress(20)

    console.log(`📝 Created test run: ${testRun.id} for sequential execution`)

    // Execute the test (reuse existing test execution logic)
    const executionResult = await executeTestSteps(testCase, device, driver)

    await job.updateProgress(90)

    // Update test run with results
    await prisma.testRun.update({
      where: { id: testRun.id },
      data: {
        status: executionResult.success ? "passed" : "failed",
        result: JSON.stringify({
          ...executionResult,
          executionId: executionId,
          sequenceIndex: sequenceIndex,
          totalInSequence: totalInSequence,
        }),
        screenshots: JSON.stringify(executionResult.screenshots || []),
        completedAt: new Date(),
        duration: executionResult.duration,
      },
    })

    await job.updateProgress(100)

    console.log(
      `✅ Sequential test ${sequenceIndex + 1}/${totalInSequence} completed: ${executionResult.success ? "PASSED" : "FAILED"}`,
    )

    return {
      success: executionResult.success,
      testRunId: testRun.id,
      testCaseId: testCaseId,
      sequenceIndex: sequenceIndex,
      executionId: executionId,
      result: executionResult,
    }
  } catch (error) {
    console.error(`❌ Sequential test ${sequenceIndex + 1}/${totalInSequence} failed:`, error)

    // Update test run with error if it was created
    try {
      const existingRun = await prisma.testRun.findFirst({
        where: {
          testCaseId: testCaseId,
          deviceId: deviceId,
          status: "running",
        },
        orderBy: { createdAt: "desc" },
      })

      if (existingRun) {
        await prisma.testRun.update({
          where: { id: existingRun.id },
          data: {
            status: "error",
            result: JSON.stringify({
              error: error.message,
              executionId: executionId,
              sequenceIndex: sequenceIndex,
              totalInSequence: totalInSequence,
            }),
            completedAt: new Date(),
          },
        })
      }
    } catch (updateError) {
      console.error("Failed to update test run with error:", updateError)
    }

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

// Move the existing test execution logic to a separate function
async function handleRegularTest(job) {
  // This is the existing test execution logic from the original worker
  // (keeping the same as before)
  return await executeRegularTest(job)
}

async function executeTestSteps(testCase, device, driver) {
  const startTime = Date.now()

  try {
    // Create WebDriver capabilities
    const capabilities = {
      platformName: testCase.app.platform === "android" ? "Android" : "iOS",
      "appium:deviceName": device.name,
      "appium:udid": device.deviceId,
      "appium:app": testCase.app.filePath,
      "appium:automationName": testCase.app.platform === "android" ? "UiAutomator2" : "XCUITest",
      "appium:newCommandTimeout": 300,
      "appium:autoGrantPermissions": true,
    }

    if (testCase.app.platform === "android" && testCase.app.packageName) {
      capabilities["appium:appPackage"] = testCase.app.packageName
      capabilities["appium:appActivity"] = testCase.app.mainActivity
    }

    // Create WebDriver session
    driver = await remote({
      protocol: "http",
      hostname: "localhost",
      port: 4723,
      path: "/",
      capabilities,
      logLevel: "error",
    })

    // Wait for app to load
    await driver.pause(3000)

    // Execute test steps
    const steps = JSON.parse(testCase.steps || "[]")
    const results = []
    const screenshots = []

    for (let i = 0; i < steps.length; i++) {
      const step = steps[i]
      console.log(`Executing step ${i + 1}: ${step.action} on ${step.target}`)

      try {
        await executeStep(driver, step, testCase.app.platform)

        // Take screenshot after each step
        const screenshot = await driver.takeScreenshot()
        screenshots.push({
          step: i + 1,
          screenshot: screenshot,
          timestamp: new Date().toISOString(),
        })

        results.push({
          step: i + 1,
          action: step.action,
          target: step.target,
          status: "passed",
          timestamp: new Date().toISOString(),
        })
      } catch (stepError) {
        console.error(`Step ${i + 1} failed:`, stepError.message)

        // Take failure screenshot
        try {
          const screenshot = await driver.takeScreenshot()
          screenshots.push({
            step: i + 1,
            screenshot: screenshot,
            timestamp: new Date().toISOString(),
            failure: true,
          })
        } catch (screenshotError) {
          console.error("Failed to take failure screenshot:", screenshotError)
        }

        results.push({
          step: i + 1,
          action: step.action,
          target: step.target,
          status: "failed",
          error: stepError.message,
          timestamp: new Date().toISOString(),
        })
        break // Stop execution on first failure
      }
    }

    const duration = Date.now() - startTime
    const allPassed = results.every((result) => result.status === "passed")

    return {
      success: allPassed,
      duration: duration,
      steps: results,
      screenshots: screenshots,
      summary: {
        total: steps.length,
        passed: results.filter((r) => r.status === "passed").length,
        failed: results.filter((r) => r.status === "failed").length,
      },
    }
  } catch (error) {
    console.error("Test execution error:", error)
    return {
      success: false,
      duration: Date.now() - startTime,
      error: error.message,
      steps: [],
      screenshots: [],
    }
  }
}

async function executeRegularTest(job) {
  const { testRunId, testCase, device, app } = job.data
  let driver = null

  try {
    console.log(`Executing test: ${testCase.name} on device: ${device.name}`)

    // Update test run status to running
    await prisma.testRun.update({
      where: { id: testRunId },
      data: {
        status: "running",
        startedAt: new Date(),
      },
    })

    // Create WebDriver capabilities
    const capabilities = {
      platformName: app.platform === "android" ? "Android" : "iOS",
      "appium:deviceName": device.name,
      "appium:app": app.filePath,
      "appium:automationName": app.platform === "android" ? "UiAutomator2" : "XCUITest",
      "appium:newCommandTimeout": 300,
      "appium:autoGrantPermissions": true,
    }

    if (app.platform === "android" && app.packageName) {
      capabilities["appium:appPackage"] = app.packageName
    }

    // Create WebDriver session
    driver = await remote({
      protocol: "http",
      hostname: "localhost",
      port: 4723,
      path: "/",
      capabilities,
      logLevel: "error",
    })

    // Wait for app to load
    await driver.pause(3000)

    // Execute test steps
    const steps = JSON.parse(testCase.steps || "[]")
    const results = []

    for (let i = 0; i < steps.length; i++) {
      const step = steps[i]
      console.log(`Executing step ${i + 1}: ${step.action} on ${step.target}`)

      try {
        await executeStep(driver, step, app.platform)
        results.push({
          step: i + 1,
          action: step.action,
          target: step.target,
          status: "passed",
          timestamp: new Date().toISOString(),
        })
      } catch (stepError) {
        console.error(`Step ${i + 1} failed:`, stepError.message)
        results.push({
          step: i + 1,
          action: step.action,
          target: step.target,
          status: "failed",
          error: stepError.message,
          timestamp: new Date().toISOString(),
        })
        break // Stop execution on first failure
      }
    }

    // Take final screenshot
    const screenshot = await driver.takeScreenshot()

    // Determine overall test result
    const allPassed = results.every((result) => result.status === "passed")
    const testStatus = allPassed ? "passed" : "failed"

    // Update test run with results
    await prisma.testRun.update({
      where: { id: testRunId },
      data: {
        status: testStatus,
        result: {
          steps: results,
          summary: {
            total: steps.length,
            passed: results.filter((r) => r.status === "passed").length,
            failed: results.filter((r) => r.status === "failed").length,
          },
        },
        screenshots: { final: screenshot },
        completedAt: new Date(),
        duration: Date.now() - new Date(job.timestamp).getTime(),
      },
    })

    console.log(`Test completed: ${testStatus}`)
    return { success: allPassed, results }
  } catch (error) {
    console.error("Test execution error:", error)

    // Update test run with error
    await prisma.testRun.update({
      where: { id: testRunId },
      data: {
        status: "error",
        result: { error: error.message },
        completedAt: new Date(),
        duration: Date.now() - new Date(job.timestamp).getTime(),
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

async function executeStep(driver, step, platform) {
  const { action, target, value } = step

  switch (action.toLowerCase()) {
    case "tap":
    case "click":
      await tapElement(driver, target, platform)
      break

    case "type":
      await typeText(driver, target, value, platform)
      break

    case "swipe":
      await swipeScreen(driver, target)
      break

    case "wait":
      const waitTime = Number.parseInt(value) || 2000
      await driver.pause(waitTime)
      break

    case "verify":
      await verifyText(driver, target, value)
      break

    case "screenshot":
      await driver.takeScreenshot()
      break

    default:
      throw new Error(`Unknown action: ${action}`)
  }

  // Small pause between steps
  await driver.pause(1000)
}

async function tapElement(driver, target, platform) {
  const selectors =
    platform === "android"
      ? [
          `android=new UiSelector().resourceId("${target}")`,
          `android=new UiSelector().text("${target}")`,
          `android=new UiSelector().textContains("${target}")`,
          `android=new UiSelector().description("${target}")`,
        ]
      : [
          `~${target}`,
          `xpath=//*[@name="${target}"]`,
          `xpath=//*[@label="${target}"]`,
          `xpath=//*[contains(@name,"${target}")]`,
        ]

  for (const selector of selectors) {
    try {
      const element = await driver.$(selector)
      if (await element.isExisting()) {
        await element.click()
        return
      }
    } catch (error) {
      continue
    }
  }

  throw new Error(`Element not found: ${target}`)
}

async function typeText(driver, target, text, platform) {
  const selectors =
    platform === "android"
      ? [
          `android=new UiSelector().resourceId("${target}")`,
          `android=new UiSelector().className("android.widget.EditText")`,
        ]
      : [`~${target}`, `xpath=//XCUIElementTypeTextField`, `xpath=//XCUIElementTypeSecureTextField`]

  for (const selector of selectors) {
    try {
      const element = await driver.$(selector)
      if (await element.isExisting()) {
        await element.setValue(text)
        return
      }
    } catch (error) {
      continue
    }
  }

  throw new Error(`Input field not found: ${target}`)
}

async function swipeScreen(driver, direction) {
  const { width, height } = await driver.getWindowSize()
  const centerX = width / 2
  const centerY = height / 2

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

  await driver.touchAction([
    { action: "press", x: swipe.startX, y: swipe.startY },
    { action: "wait", ms: 1000 },
    { action: "moveTo", x: swipe.endX, y: swipe.endY },
    { action: "release" },
  ])
}

async function verifyText(driver, target, expectedText) {
  const pageSource = await driver.getPageSource()
  if (!pageSource.includes(expectedText || target)) {
    throw new Error(`Text not found: ${expectedText || target}`)
  }
}

worker.on("completed", (job, result) => {
  console.log(`Job ${job.id} completed successfully`)
})

worker.on("failed", (job, err) => {
  console.error(`Job ${job.id} failed:`, err.message)
})

console.log("Test worker is running and waiting for jobs...")

process.on("SIGINT", async () => {
  console.log("Shutting down test worker...")
  await worker.close()
  await connection.quit()
  process.exit(0)
})

process.on("SIGTERM", async () => {
  console.log("Shutting down test worker...")
  await worker.close()
  await connection.quit()
  process.exit(0)
})
