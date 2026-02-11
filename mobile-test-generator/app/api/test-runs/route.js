import { NextResponse } from "next/server"
import prisma from "../../../lib/database.js"
import WebDriverIOTestRunner from "../../../lib/webdriverioTestRunner.js"
import fs from "fs"

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url)
    const projectId = searchParams.get("projectId")

    console.log("📊 Fetching test runs for project:", projectId)

    const whereClause = projectId ? { projectId } : {}

    const testRuns = await prisma.testRun.findMany({
      where: whereClause,
      include: {
        testCase: {
          include: {
            app: true,
          },
        },
        device: true,
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    })

    console.log("📊 Found test runs:", testRuns.length)

    // Parse JSON fields safely
    const testRunsWithParsedData = testRuns.map((run) => {
      try {
        return {
          ...run,
          result: run.result ? JSON.parse(run.result) : null,
          screenshots: run.screenshots ? JSON.parse(run.screenshots) : null,
        }
      } catch (parseError) {
        console.error("Error parsing test run data:", parseError)
        return {
          ...run,
          result: { error: "Failed to parse result data" },
          screenshots: null,
        }
      }
    })

    return NextResponse.json({ success: true, testRuns: testRunsWithParsedData })
  } catch (error) {
    console.error("❌ Error fetching test runs:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch test runs: " + error.message }, { status: 500 })
  }
}

export async function POST(request) {
  let body
  try {
    body = await request.json()
    console.log("📝 Received request body:", body)
  } catch (parseError) {
    console.error("❌ Failed to parse request body:", parseError)
    return NextResponse.json(
      {
        success: false,
        error: "Invalid JSON in request body",
        details: parseError.message,
      },
      { status: 400 },
    )
  }

  try {
    console.log("🚀 Starting WebDriverIO test execution...")

    const { testCaseId, deviceId, projectId } = body

    console.log("📝 Extracted parameters:", { testCaseId, deviceId, projectId })

    // Validate required fields
    const missingFields = []
    if (!testCaseId) missingFields.push("testCaseId")
    if (!deviceId) missingFields.push("deviceId")
    if (!projectId) missingFields.push("projectId")

    if (missingFields.length > 0) {
      console.error("❌ Missing required fields:", missingFields)
      return NextResponse.json(
        {
          success: false,
          error: `Missing required fields: ${missingFields.join(", ")}`,
          received: { testCaseId, deviceId, projectId },
          missingFields,
        },
        { status: 400 },
      )
    }

    // Validate test case exists
    console.log("🔍 Looking up test case:", testCaseId)
    const testCase = await prisma.testCase.findUnique({
      where: { id: testCaseId },
      include: {
        app: true,
        project: true,
      },
    })

    if (!testCase) {
      console.error("❌ Test case not found:", testCaseId)
      return NextResponse.json({ success: false, error: `Test case not found: ${testCaseId}` }, { status: 404 })
    }

    // Validate project matches
    if (testCase.projectId !== projectId) {
      console.error("❌ Project mismatch:", { testCaseProject: testCase.projectId, requestProject: projectId })
      return NextResponse.json(
        { success: false, error: "Test case does not belong to the specified project" },
        { status: 400 },
      )
    }

    // CRITICAL DEBUG: Log current app data
    console.log("🔍 Current app data BEFORE analysis:", {
      id: testCase.app?.id,
      name: testCase.app?.name,
      packageName: testCase.app?.packageName,
      mainActivity: testCase.app?.mainActivity,
      filePath: testCase.app?.filePath,
      fileExists: testCase.app?.filePath ? fs.existsSync(testCase.app.filePath) : false,
    })

    // Validate APK file exists
    if (!testCase.app?.filePath) {
      console.error("❌ APK file path is missing")
      return NextResponse.json(
        {
          success: false,
          error: "APK file path is missing from app record",
          appData: testCase.app,
        },
        { status: 400 },
      )
    }

    // Check if APK file exists
    if (!fs.existsSync(testCase.app.filePath)) {
      console.error("❌ APK file not found at path:", testCase.app.filePath)
      return NextResponse.json(
        {
          success: false,
          error: `APK file not found at path: ${testCase.app.filePath}`,
          filePath: testCase.app.filePath,
        },
        { status: 400 },
      )
    }

    // CRITICAL FIX: Run APK analysis with detailed error handling
    console.log("🔍 Starting detailed APK analysis...")

    let analysisResult
    try {
      // Import APKAnalyzer
      const APKAnalyzer = (await import("../../../lib/apkAnalyzer.js")).default

      // Run analysis with timeout
      console.log("⏱️ Running APK analysis with 60 second timeout...")
      analysisResult = await Promise.race([
        APKAnalyzer.analyzeAPK(testCase.app.filePath),
        new Promise((_, reject) => setTimeout(() => reject(new Error("APK analysis timeout after 60 seconds")), 60000)),
      ])

      console.log("📊 APK analysis completed:", analysisResult)
    } catch (analysisError) {
      console.error("❌ APK analysis error:", analysisError)
      console.error("❌ APK analysis error stack:", analysisError.stack)

      return NextResponse.json(
        {
          success: false,
          error: `APK analysis failed: ${analysisError.message}`,
          apkPath: testCase.app.filePath,
          errorType: "analysis-error",
          stack: analysisError.stack,
        },
        { status: 400 },
      )
    }

    // Validate analysis result
    if (!analysisResult) {
      console.error("❌ APK analysis returned null/undefined")
      return NextResponse.json(
        {
          success: false,
          error: "APK analysis returned null result",
          apkPath: testCase.app.filePath,
          errorType: "null-result",
        },
        { status: 400 },
      )
    }

    if (!analysisResult.success) {
      console.error("❌ APK analysis failed:", analysisResult.error)
      return NextResponse.json(
        {
          success: false,
          error: `APK analysis failed: ${analysisResult.error || "Unknown error"}`,
          apkPath: testCase.app.filePath,
          analysisResult: analysisResult,
          errorType: "analysis-failed",
        },
        { status: 400 },
      )
    }

    // Validate required data from analysis
    if (!analysisResult.packageName) {
      console.error("❌ Package name not found in analysis")
      return NextResponse.json(
        {
          success: false,
          error: "Package name not found in APK analysis",
          analysisResult: analysisResult,
          errorType: "missing-package-name",
        },
        { status: 400 },
      )
    }

    if (!analysisResult.mainActivity) {
      console.error("❌ Main activity not found in analysis")
      return NextResponse.json(
        {
          success: false,
          error: "Main activity not found in APK analysis",
          analysisResult: analysisResult,
          errorType: "missing-main-activity",
        },
        { status: 400 },
      )
    }

    // Update app in database with analyzed data
    console.log("💾 Updating app with analyzed data...")
    try {
      const updatedApp = await prisma.app.update({
        where: { id: testCase.app.id },
        data: {
          packageName: analysisResult.packageName,
          mainActivity: analysisResult.mainActivity,
          updatedAt: new Date(),
        },
      })

      // Update testCase.app object for immediate use
      testCase.app.packageName = updatedApp.packageName
      testCase.app.mainActivity = updatedApp.mainActivity

      console.log("✅ App updated successfully:", {
        packageName: testCase.app.packageName,
        mainActivity: testCase.app.mainActivity,
      })
    } catch (updateError) {
      console.error("❌ Failed to update app in database:", updateError)
      return NextResponse.json(
        {
          success: false,
          error: `Failed to update app in database: ${updateError.message}`,
          errorType: "database-update-error",
        },
        { status: 500 },
      )
    }

    // Continue with device validation and test execution...
    // (rest of the code remains the same)

    // CRITICAL FIX: Validate device exists with the exact ID format from your database
    console.log("🔍 Looking up device with ID:", deviceId)
    console.log("📝 Device ID type:", typeof deviceId)
    console.log("📝 Device ID length:", deviceId?.length)

    // The deviceId from the frontend should be the database record ID (like "cmc0ijjy800001ju5vv1y5ytu")
    const deviceRecord = await prisma.device.findUnique({
      where: { id: deviceId }, // Use the database record ID directly
    })

    if (!deviceRecord) {
      console.error("❌ Device not found in database with ID:", deviceId)

      // List all available devices for debugging
      const allDevices = await prisma.device.findMany({
        select: { id: true, deviceId: true, name: true, status: true },
      })
      console.log("📱 Available devices in database:", allDevices)

      // Check if they sent the actual device ID instead of database ID
      const deviceByActualId = await prisma.device.findUnique({
        where: { deviceId: deviceId },
      })

      if (deviceByActualId) {
        return NextResponse.json(
          {
            success: false,
            error: `Device ID format error. You sent the actual device ID "${deviceId}" but we need the database record ID "${deviceByActualId.id}".`,
            correctDeviceId: deviceByActualId.id,
            actualDeviceId: deviceId,
            suggestion: "The frontend should use the database record ID, not the actual device ID",
          },
          { status: 400 },
        )
      }

      return NextResponse.json(
        {
          success: false,
          error: `Device not found with ID: ${deviceId}`,
          availableDevices: allDevices,
          suggestion: "Please refresh the device list and try again",
        },
        { status: 404 },
      )
    }

    console.log("✅ Found device record:", {
      databaseId: deviceRecord.id,
      actualDeviceId: deviceRecord.deviceId,
      name: deviceRecord.name,
      status: deviceRecord.status,
    })

    // Verify device is still active
    if (deviceRecord.status !== "connected" && deviceRecord.status !== "online") {
      console.warn("⚠️ Device is not in connected status:", deviceRecord.status)

      // Try to update device status by checking if it's actually available
      try {
        const deviceCheckResponse = await fetch(`http://localhost:3000/api/devices/${deviceRecord.deviceId}/status`)
        if (deviceCheckResponse.ok) {
          // Device is available, update status
          await prisma.device.update({
            where: { id: deviceRecord.id },
            data: {
              status: "connected",
              lastSeen: new Date(),
            },
          })
          console.log("✅ Device status updated to connected")
        } else {
          return NextResponse.json(
            {
              success: false,
              error: `Device ${deviceRecord.name} (${deviceRecord.deviceId}) is not available or offline`,
              deviceStatus: deviceRecord.status,
            },
            { status: 400 },
          )
        }
      } catch (statusError) {
        console.error("❌ Error checking device status:", statusError)
        return NextResponse.json(
          {
            success: false,
            error: `Cannot verify device availability: ${statusError.message}`,
          },
          { status: 400 },
        )
      }
    }

    // Update device last seen
    await prisma.device.update({
      where: { id: deviceRecord.id },
      data: { lastSeen: new Date() },
    })

    console.log("📝 Creating test run with validated IDs:", {
      testCaseId: testCase.id,
      deviceId: deviceRecord.id, // Use database record ID for foreign key
      projectId: testCase.projectId,
      actualDeviceId: deviceRecord.deviceId, // Actual device ID for execution
    })

    // Create test run record - this should work now with proper foreign key
    const testRun = await prisma.testRun.create({
      data: {
        testCaseId: testCase.id,
        deviceId: deviceRecord.id, // This is the database record ID that should work as foreign key
        projectId: testCase.projectId,
        status: "pending",
        result: JSON.stringify({
          message: "WebDriverIO test queued for execution",
          actualDeviceId: deviceRecord.deviceId,
          deviceName: deviceRecord.name,
          timestamp: new Date().toISOString(),
        }),
        screenshots: JSON.stringify([]),
      },
      include: {
        testCase: {
          include: {
            app: true,
          },
        },
        device: true,
      },
    })

    console.log("✅ Test run created successfully:", {
      testRunId: testRun.id,
      testCaseId: testRun.testCaseId,
      deviceDatabaseId: testRun.deviceId,
      actualDeviceId: deviceRecord.deviceId,
    })

    // Start WebDriverIO test execution asynchronously with analyzed app data
    executeWebDriverIOTest(testRun, testCase, deviceRecord.deviceId, deviceRecord)

    return NextResponse.json({
      success: true,
      message: "WebDriverIO test execution started",
      testRun: {
        ...testRun,
        result: JSON.parse(testRun.result),
        screenshots: JSON.parse(testRun.screenshots),
      },
      actualDeviceId: deviceRecord.deviceId,
      deviceName: deviceRecord.name,
    })
  } catch (error) {
    console.error("❌ Error creating test run:", error)
    console.error("❌ Error stack:", error.stack)

    // Check if it's a foreign key constraint error
    if (error.message.includes("Foreign key constraint")) {
      console.error("❌ Foreign key constraint violation details:", {
        testCaseId: body?.testCaseId,
        deviceId: body?.deviceId,
        projectId: body?.projectId,
      })

      return NextResponse.json(
        {
          success: false,
          error: "Database foreign key constraint error. Please run the database schema fix script.",
          details: error.message,
          suggestion: "Run: node scripts/fix-foreign-keys.js",
        },
        { status: 500 },
      )
    }

    return NextResponse.json(
      {
        success: false,
        error: `Failed to create test run: ${error.message}`,
        details: error.stack,
      },
      { status: 500 },
    )
  }
}

// WebDriverIO test execution function (same as before)
async function executeWebDriverIOTest(testRun, testCase, actualDeviceId, deviceRecord) {
  const testRunner = new WebDriverIOTestRunner()

  try {
    console.log("🎬 Starting WebDriverIO test execution for:", testRun.id)
    console.log("📱 Using actual device ID:", actualDeviceId)

    // Update status to running
    await prisma.testRun.update({
      where: { id: testRun.id },
      data: {
        status: "running",
        startedAt: new Date(),
        result: JSON.stringify({
          message: "WebDriverIO test execution started",
          actualDeviceId: actualDeviceId,
          deviceName: deviceRecord.name,
          timestamp: new Date().toISOString(),
        }),
      },
    })

    // Parse test steps
    const steps = typeof testCase.steps === "string" ? JSON.parse(testCase.steps) : testCase.steps || []
    console.log("📋 Executing", steps.length, "test steps with WebDriverIO")

    if (steps.length === 0) {
      throw new Error("No test steps found in test case")
    }

    // Prepare device info for WebDriverIO
    const device = {
      id: actualDeviceId,
      name: deviceRecord.name,
      platform: deviceRecord.platform || "Android",
      version: deviceRecord.version || "11.0",
    }

    // Execute test with WebDriverIO
    const executionResult = await testRunner.executeTest(testCase, device, testCase.app)

    // Calculate results based on WebDriverIO output
    let overallStatus = "passed"
    let stepResults = []

    if (executionResult.success) {
      // Parse WebDriverIO output for step results
      stepResults = steps.map((step, index) => ({
        step: index + 1,
        action: step.action,
        target: step.target,
        value: step.value || "",
        status: "passed", // WebDriverIO will throw if steps fail
        duration: Math.floor(executionResult.duration / steps.length),
        timestamp: new Date().toISOString(),
        details: `Successfully executed ${step.action} with WebDriverIO`,
      }))
    } else {
      overallStatus = "failed"
      stepResults = steps.map((step, index) => ({
        step: index + 1,
        action: step.action,
        target: step.target,
        value: step.value || "",
        status: "failed",
        duration: 0,
        timestamp: new Date().toISOString(),
        error: executionResult.error,
        details: `Failed during WebDriverIO execution`,
      }))
    }

    // Create final result
    const finalResult = {
      status: overallStatus,
      steps: stepResults,
      summary: {
        total: steps.length,
        passed: stepResults.filter((r) => r.status === "passed").length,
        failed: stepResults.filter((r) => r.status === "failed").length,
        duration: executionResult.duration,
        successRate: ((stepResults.filter((r) => r.status === "passed").length / steps.length) * 100).toFixed(1),
      },
      device: {
        actualDeviceId: actualDeviceId,
        databaseId: deviceRecord.id,
        name: deviceRecord.name,
      },
      app: {
        name: testCase.app?.name || "Unknown App",
        platform: testCase.app?.platform || "unknown",
        filePath: testCase.app?.filePath,
        packageName: testCase.app?.packageName,
      },
      execution: {
        startTime: new Date().toISOString(),
        endTime: new Date().toISOString(),
        environment: "webdriverio-appium",
        method: "WebDriverIO",
        stdout: executionResult.stdout,
        stderr: executionResult.stderr,
        testFile: executionResult.testFile,
        configFile: executionResult.configFile,
      },
    }

    // Update test run with final results
    await prisma.testRun.update({
      where: { id: testRun.id },
      data: {
        status: overallStatus,
        result: JSON.stringify(finalResult),
        screenshots: JSON.stringify([]), // WebDriverIO handles screenshots internally
        completedAt: new Date(),
        duration: executionResult.duration,
      },
    })

    console.log(`✅ WebDriverIO test execution completed: ${overallStatus}`)

    // Cleanup test files
    await testRunner.cleanup(testCase)
  } catch (error) {
    console.error("❌ Error during WebDriverIO test execution:", error)

    try {
      // Update test run with error
      await prisma.testRun.update({
        where: { id: testRun.id },
        data: {
          status: "error",
          result: JSON.stringify({
            error: error.message,
            actualDeviceId: actualDeviceId,
            deviceName: deviceRecord?.name,
            timestamp: new Date().toISOString(),
            stack: error.stack,
            type: "webdriverio-execution-error",
          }),
          screenshots: JSON.stringify([]),
          completedAt: new Date(),
          duration: 0,
        },
      })
    } catch (updateError) {
      console.error("❌ Failed to update test run with error:", updateError)
    }

    // Cleanup test files
    try {
      await testRunner.cleanup(testCase)
    } catch (cleanupError) {
      console.warn("⚠️ Cleanup warning:", cleanupError.message)
    }
  }
}
